# -*- coding: utf-8 -*-
"""RiftMester Support Draft – élő hősválasztás-követő.

A /api/champselect JSON-jából (CLIENT.champselect() kimenete) követi a fázist, a látható pickeket és a banokat, és minden érdemi
változásnál újraszámolja az ajánlást a support_draft_engine.SupportDraftEngine-nel. Nem hív hálózatot, nem ír a LoL-kliensbe,
nem választ és nem lockol a játékos helyett.

Alapelvek:
  * Az ajánlás a LOCKOLT pickekből számol. Az előválasztás (hover) külön, „nem végleges” jelöléssel, külön listában jelenik meg.
  * Az ellenfél szerepét nem találja ki: csak a kliens által adott pozíció (assignedPosition) vagy a kézi felülírás számít.
    Bizonytalan szerepű (flex) ellenséges pickhez a kimenet override-jelöltet ad (`unknownEnemies`), a döntés a felhasználóé.
  * Amíg az ellenséges support nem azonosított: blind-rangsor. Azonosítás után: matchup-rangsor.
  * Saját lock után az ajánlás helyett a választott support indoklása jön (az adatcsomagból; gameplan-szöveg nincs benne).
"""

SLOTS = ("adc", "jungle", "eadc", "esup")
SLOT_HU = {"adc": "Szövetséges ADC", "jungle": "Szövetséges jungle", "eadc": "Ellenséges ADC", "esup": "Ellenséges support"}
NOT_APPLICABLE_MODES = ("aram", "mayhem")


def _norm_id(x):
    return str(x) if x not in (None, "", 0, "0") else None


class SupportDraftTracker:
    def __init__(self, engine, id_map):
        """id_map: {"<LCU numerikus kulcs>": "<Data Dragon id>"} (a RiftMester STATIC.champions-ából)."""
        self.engine = engine
        self.id_map = dict(id_map or {})
        self._last = None          # előző számítás (bemenet + rangsor) a változás-magyarázathoz
        self._game = None

    # ---- segédek
    def dragon(self, key):
        return self.id_map.get(str(key)) if key is not None else None

    def name(self, dragon_id):
        return self.engine.display(dragon_id) if dragon_id else None

    # ---- a draft bemenete a champselect JSON-ból
    def _slots(self, cs, ov):
        """-> (slots{slot: {...}}, unknown_enemies, me)"""
        my_team, their = cs.get("myTeam") or [], cs.get("theirTeam") or []
        me = next((m for m in my_team if m.get("me")), {}) or {}
        slots = {s: {"champ": None, "name": None, "status": "none", "source": None, "cell": None} for s in SLOTS}

        def put(slot, m, source):
            key = m.get("champ") or m.get("hover")
            d = self.dragon(key)
            if not d:
                return
            slots[slot] = {"champ": d, "name": self.name(d), "status": "locked" if m.get("champ") else "hover", "source": source, "cell": m.get("cell")}

        by_cell = {m.get("cell"): m for m in my_team + their}
        # szövetségesek: kliens-pozíció, kézi felülírás előnyben
        for slot, pos in (("adc", "adc"), ("jungle", "jungle")):
            cell = ov.get(slot)
            if cell is not None and cell in by_cell and by_cell[cell] in my_team:
                put(slot, by_cell[cell], "kézi")
                continue
            if cell == "none":
                continue
            m = next((x for x in my_team if x.get("pos") == pos and not x.get("me")), None)
            if m:
                put(slot, m, "kliens")
        # ellenfél: kliens-pozíció VAGY kézi felülírás; semmi más
        unknown = []
        manual_cells = {}
        for slot in ("eadc", "esup"):
            cell = ov.get(slot)
            if cell is not None and cell != "none" and cell in by_cell and by_cell[cell] in their:
                manual_cells[slot] = cell
        for slot, pos in (("esup", "support"), ("eadc", "adc")):
            if slot in manual_cells:
                put(slot, by_cell[manual_cells[slot]], "kézi")
            elif ov.get(slot) == "none":
                continue
            else:
                m = next((x for x in their if x.get("pos") == pos and (x.get("champ") or x.get("hover"))), None)
                if m and m.get("cell") not in manual_cells.values():
                    put(slot, m, "kliens")
        taken_cells = {v["cell"] for v in slots.values() if v["cell"] is not None}
        for m in their:
            key = m.get("champ") or m.get("hover")
            if key and m.get("cell") not in taken_cells:
                # nincs megbízható szerep: a felhasználó döntheti el (override)
                d = self.dragon(key)
                unknown.append({"cell": m.get("cell"), "champ": d, "name": self.name(d) if d else None, "key": str(key),
                                "status": "locked" if m.get("champ") else "hover", "clientPos": m.get("pos"),
                                "inSupportData": bool(d and (self.engine.champ(d) or {}).get("support")),
                                "inAdcData": bool(d and (self.engine.champ(d) or {}).get("botCarry"))})
        return slots, unknown, me

    @staticmethod
    def _draft(slots, include_hover):
        out = {}
        for s, v in slots.items():
            if v["champ"] and (v["status"] == "locked" or include_hover):
                out[s] = v["champ"]
        return out

    # ---- a fő belépési pont
    def update(self, cs, *, overrides=None, pool=None, use_pool=False, include_offmeta=False, i_am_support=None, top=8):
        ov = overrides or {}
        if not cs or not cs.get("active"):
            self._last = None
            return {"state": "inactive", "connected": bool((cs or {}).get("connected")), "patch": self.engine.patch}
        if (cs.get("queueMode") or "") in NOT_APPLICABLE_MODES:
            return {"state": "not_applicable", "reason": "queue", "queueMode": cs.get("queueMode"), "patch": self.engine.patch}
        game = cs.get("gameId")
        if self._game != game:
            self._last = None
            self._game = game
        slots, unknown, me = self._slots(cs, ov)
        my_pos = me.get("pos")
        role_source = "kliens" if my_pos else "ismeretlen"
        support = (my_pos == "support") if my_pos else None
        if i_am_support is True:
            support, role_source = True, "kézi"
        elif i_am_support is False:
            support, role_source = False, "kézi"
        timer = cs.get("timer") or {}
        my_turn = cs.get("myTurn")
        my_locked = _norm_id(me.get("champ"))
        my_hover = _norm_id(me.get("hover"))
        bans_m, bans_t = [self.dragon(k) for k in (cs.get("bans") or {}).get("mine", [])], [self.dragon(k) for k in (cs.get("bans") or {}).get("theirs", [])]
        bans = [b for b in bans_m + bans_t if b]
        locked_all = []
        for m in (cs.get("myTeam") or []) + (cs.get("theirTeam") or []):
            if m.get("champ") and self.dragon(m["champ"]):
                locked_all.append(self.dragon(m["champ"]))
        gone = sorted(set(bans) | set(locked_all))
        ally_hovers = {self.dragon(m["hover"]) for m in (cs.get("myTeam") or []) if m.get("hover") and not m.get("champ") and not m.get("me") and self.dragon(m["hover"])}

        res = {"state": None, "patch": self.engine.patch, "phase": timer.get("phase"), "left": timer.get("left"), "myTurn": my_turn,
               "myRole": my_pos, "roleSource": role_source, "slots": slots, "unknownEnemies": unknown, "unavailable": {"bans": [self.name(b) for b in bans], "locked": [self.name(d) for d in locked_all]},
               "queueMode": cs.get("queueMode"), "overrides": ov}
        if support is False:
            res["state"] = "not_support"
            self._last = None
            return res
        if support is None:
            res["state"] = "role_unknown"      # a kliens nem adott pozíciót: a felhasználó jelölheti meg, hogy supportot játszik
            return res

        final = self._draft(slots, False)
        with_h = self._draft(slots, True)
        blind = "esup" not in final
        res["mode"] = "blind" if blind else "matchup"
        res["modeReason"] = "enemy_support_unknown" if blind else "enemy_support_known"
        res["draftInputs"] = {s: (v["name"], v["status"], v["source"]) for s, v in slots.items() if v["champ"]}
        res["myHover"] = self.name(self.dragon(my_hover)) if my_hover and not my_locked else None

        if my_locked:
            d_mine = self.dragon(my_locked)
            res["state"] = "locked"
            res["mine"] = self.engine.explain(final, d_mine) if d_mine else None
            res["mine_in_data"] = bool(res["mine"])
            self._last = None
            return res

        pool_list = pool if (use_pool and pool) else None
        kw = dict(unavailable=gone, include_offmeta=include_offmeta)
        rec_final = self.engine.rank(final, **kw)
        rec_pool = self.engine.rank(final, pool=pool, **kw) if (pool and use_pool) else None
        res["recommend"] = {"final": self._pack(rec_final, top, ally_hovers), "poolFinal": self._pack(rec_pool, top, ally_hovers) if rec_pool is not None else None,
                            "count": len(rec_final)}
        res["withHover"] = None
        if with_h != final:
            rh = self.engine.rank(with_h, **kw)
            esup_h = "esup" in with_h
            res["withHover"] = {"provisional": True, "mode": "matchup" if esup_h else "blind", "extra": sorted(set(with_h) - set(final)) if True else [],
                                "extraNames": {s: slots[s]["name"] for s in set(with_h) - set(final)}, "list": self._pack(rh, top, ally_hovers)}
        res["state"] = "my_turn" if my_turn == "pick" else ("my_ban" if my_turn == "ban" else ("planning" if timer.get("phase") == "PLANNING" else "waiting"))
        res["change"] = self._change(final, gone, blind, rec_final)
        self._last = {"final": dict(final), "gone": set(gone), "blind": blind, "rank": {r["champId"]: r for r in rec_final}, "order": [r["champId"] for r in rec_final]}
        return res

    def _pack(self, recs, top, ally_hovers):
        if recs is None:
            return None
        out = []
        for r in recs[:top]:
            x = dict(r)
            x["allyHover"] = r["champId"] in ally_hovers
            out.append(x)
        return out

    # ---- mi változott az előző számításhoz képest és miért
    def _change(self, final, gone, blind, recs):
        L = self._last
        if L is None:
            return {"first": True, "inputs": [], "moves": [], "text": "Első számítás ebben a hősválasztásban."}
        inputs = []
        for s in SLOTS:
            a, b = L["final"].get(s), final.get(s)
            if a != b:
                inputs.append({"slot": s, "from": self.name(a), "to": self.name(b)})
        sup = lambda c: bool((self.engine.champ(c) or {}).get("support"))      # csak a support-jelöltek kiesése érdemi
        newly_gone = sorted(c for c in set(gone) - L["gone"] if sup(c))
        back = sorted(c for c in L["gone"] - set(gone) if sup(c))
        if blind != L["blind"]:
            inputs.append({"slot": "mode", "from": "blind" if L["blind"] else "matchup", "to": "blind" if blind else "matchup"})
        moves = []
        new_order = [r["champId"] for r in recs]
        for i, r in enumerate(recs[:8]):
            cid = r["champId"]
            old = L["rank"].get(cid)
            old_pos = L["order"].index(cid) + 1 if cid in L["order"] else None
            if old_pos == i + 1 and old and old["label"] == r["label"]:
                continue
            added = [x for x in r["reasons"] if x not in (old["reasons"] if old else [])]
            removed = [x for x in (old["reasons"] if old else []) if x not in r["reasons"]]
            base_from = old["blindTier"] if old and old.get("blindBase") is not None else None
            base_to = r["blindTier"] if r.get("blindBase") is not None else None
            base_changed = base_from != base_to
            cause = "reasons" if (added or removed) else ("blind_base" if base_changed else "relative")   # relative: más jelöltek pontja változott
            moves.append({"champ": r["name"], "from": old_pos, "to": i + 1, "labelFrom": old["label"] if old else None, "label": r["label"],
                          "added": added, "removed": removed, "blindFrom": base_from, "blindTo": base_to, "cause": cause})
        dropped = [self.name(c) for c in L["order"][:5] if c not in new_order[:5] and c in gone]
        txt = []
        for c in inputs:
            txt.append("%s: %s → %s" % (SLOT_HU.get(c["slot"], c["slot"]), c["from"] or "—", c["to"] or "—"))
        if newly_gone:
            txt.append("kikerült (tiltva/lockolva): " + ", ".join(str(self.name(x)) for x in newly_gone))
        if back:
            txt.append("visszakerült (már nem tiltott/lockolt): " + ", ".join(str(self.name(x)) for x in back))
        return {"first": False, "inputs": inputs, "newlyUnavailable": [self.name(x) for x in newly_gone], "backAvailable": [self.name(x) for x in back],
                "moves": moves, "droppedFromTop": dropped, "text": "; ".join(txt) if txt else "Nincs érdemi változás."}
