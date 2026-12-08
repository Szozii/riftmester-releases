# -*- coding: utf-8 -*-
"""RiftMester Support Draft – önálló pontozómotor.

Csak a nyilvánosan megfigyelhető rangsorolási viselkedést valósítja meg (a coachkarakal.com/drafting oldal leírása + fekete dobozos
megfigyelés azonos bemenetekkel), a Coach Karakal oldalának kódja nélkül. Az adatcsomag (support_draft_data.txt – JSON tartalom; a frissítő .json kiterjesztést nem engedélyez) külön fájl;
a motor futás közben SEMMILYEN hálózati hívást nem végez, és nem függ a RiftMester szerverétől.

Minden szabály állapota (RULES) külön jelölt:
  documented  – az oldal nyilvános leírása kimondja
  inferred    – a leírás nem adja meg; az azonos bemenetű megfigyelésekből következtetett, és a mérésen (tools/ui_test/support_draft_compare.py
                + a megfigyelés-korpusz) ellenőrzött. NEM hivatalos érték.
  assumed     – nincs megfigyelés; saját feltételezés, külön jelölve.
Az eredmény NEM „1:1 egyezés” a referenciával: az egyezést a support_draft_compare.py méri, és csak ugyanarra a patch-re (adatcsomag.patch) érvényes.
"""
import json
import math
import os
import re

RULES = [
    {"id": "levels", "status": "documented", "text": "Minden szinergia és counter 1–3 erősségű; az erősebb többet számít (3 = Combo / Hard counter)."},
    {"id": "level_weights", "status": "inferred", "text": "Szintsúlyok: L1 = 1,0; L2 = 1,5; L3 = 2,0 pont (az oldal számot nem közöl). A 2612 megfigyelt kártya mindegyik címkéjét adja; L1 = 1-re normálva a megfigyelések L2-t 1,50–1,65 közé, L3-at pontosan 2,0-ra szorítják (a 1,5 a tartomány alja, nem igazolt pontérték)."},
    {"id": "positive_relations", "status": "documented", "text": "ADC-szinergia, jungle-szinergia, az ellenséges support counterelése, az ellenséges ADC elleni erő: +pont."},
    {"id": "negative_relations", "status": "documented", "text": "Az ellenséges support counterel minket; az ellenséges ADC counterel minket: −pont (ugyanazokkal a szintsúlyokkal)."},
    {"id": "relation_sources", "status": "inferred", "text": "Adatmezők: support.counters = a hőst counterelő supportok; support.adcCounters = a hőst counterelő ADC-k; botCarry.counteredBySupports = az ADC-t counterelő supportok; *.bestSupports = szinergia. A megfigyelt kártyacímkékkel egyeztetve."},
    {"id": "blind", "status": "documented", "text": "Blind pick: a support blind-értékelése + szinergia az ADC-vel és a jungle-lel; kikapcsol, amint az ellenséges support ismert."},
    {"id": "blind_base", "status": "inferred", "text": "Blind alappontok: Avoid −2, Bad −1, Decent 1, Good 2, Strong 3, OP 4."},
    {"id": "ladder", "status": "inferred", "text": "Címke = floor(pont) létrán: ≤−2 Avoid, −1 Bad, 0 Low impact, 1 Decent, 2 Good, 3 Strong, 4 OP, 5 Mega OP, ≥6 Giga OP."},
    {"id": "ladder_clamp", "status": "assumed", "text": "A létra két vége (Avoid / Giga OP) levágott; a korpuszban −2 alatti és 6 feletti pont nem fordult elő."},
    {"id": "tiers", "status": "documented", "text": "Rangsor Giga OP-tól Avoid-ig; a támogató tier (S+ … D) a Coach K saját tier-listájából."},
    {"id": "tier_threshold", "status": "inferred", "text": "Tier-küszöb: azonos létra-fokon belül a support-tier dönt (S+ > S > A+ > A > A- > B+ > B > B- > C+ > C > C- > D)."},
    {"id": "tie_break", "status": "inferred", "text": "Holtverseny (azonos fok és tier): a tierlist.placements.high lista sorrendje (Splus, S, A, B, WR sávok, soron belüli sorrend); ami nincs a listán, a végére kerül."},
    {"id": "candidates", "status": "inferred", "text": "Nem blind módban csak az kap helyet, akinek van legalább egy reláció; blindben minden meta support."},
    {"id": "offmeta", "status": "documented", "text": "Off-meta supportok alapból rejtettek („SHOW OFF-META SUPPORTS”). A bekapcsolt állapotban a referencia csak egy részüket mutatja; ennek feltétele NEM azonosított (3 megfigyelt eset: blindben csak ≥ Good, matchupban csak ≥ 0 fok), ezért az include_offmeta mód NEM egyezik a referenciával, az app felülete nem is kínálja."},
    {"id": "used_excluded", "status": "inferred", "text": "A draftban már szereplő hős (ADC, jungle, ellenséges ADC/support) nem ajánlható."},
    {"id": "own_pool", "status": "assumed", "text": "Saját pool: külön lista ugyanazzal a pontozással, csak a pool tagjaiból (az oldal ezt bejelentkezéshez köti; a pontos viselkedés nem megfigyelhető)."},
    {"id": "blind_with_enemy_adc", "status": "inferred", "text": "Ismert ellenséges ADC mellett (support nélkül) a blind alappont megmarad, és az ADC-relációk hozzáadódnak."},
]

LADDER = {-2: "Avoid", -1: "Bad", 0: "Low impact", 1: "Decent", 2: "Good", 3: "Strong", 4: "OP", 5: "Mega OP", 6: "Giga OP"}
LABEL_ORDER = ["Avoid", "Bad", "Low impact", "Decent", "Good", "Strong", "OP", "Mega OP", "Giga OP"]
LEVEL_WEIGHT = {1: 1.0, 2: 1.5, 3: 2.0}
BLIND_BASE = {"Avoid": -2, "Bad": -1, "Decent": 1, "Good": 2, "Strong": 3, "OP": 4}
TIERS = ["D", "C-", "C", "C+", "B-", "B", "B+", "A-", "A", "A+", "S", "S+"]
POSITIVE = ("adcSyn", "jgSyn", "strongVsAdc", "countersEs")
NEGATIVE = ("weakIntoAdc", "counteredByEs")


def norm(s):
    return re.sub(r"[^a-z]", "", str(s or "").lower())


def rung(score):
    return max(-2, min(6, math.floor(score)))


class SupportDraftEngine:
    def __init__(self, data):
        self.data = data
        self.patch = data.get("patch")
        self.champs = data["champions"]
        self._by = {}
        for c in self.champs:
            for k in (c.get("champId"), c.get("name")):
                if k:
                    self._by[norm(k)] = c
        self.supports = [c for c in self.champs if c.get("support")]
        # holtverseny-sorrend: a tierlist.placements.high lista
        hi, i = {}, 0
        high = (data.get("tierlist") or {}).get("placements", {}).get("high", {})
        for band in ("Splus", "S", "A", "B", "WR"):
            for n in high.get(band, []):
                hi.setdefault(norm(n), i)
                i += 1
        self._hi = hi

    @classmethod
    def from_file(cls, path):
        with open(path, encoding="utf-8") as f:
            return cls(json.load(f))

    def champ(self, key):
        return self._by.get(norm(key)) if key else None

    def display(self, key):
        c = self.champ(key)
        return (c["name"].replace("*", "") if c else str(key))

    # -- relációk (név, szint)
    @staticmethod
    def _in(lst, c):
        ks = {norm(c.get("champId")), norm(c.get("name"))}
        return bool(ks & {norm(x) for x in (lst or [])})

    @staticmethod
    def _lv(d, c):
        ks = {norm(c.get("champId")), norm(c.get("name"))}
        for k, v in (d or {}).items():
            if norm(k) in ks:
                return int(v)
        return 1

    def relations(self, draft, S):
        A, J = self.champ(draft.get("adc")), self.champ(draft.get("jungle"))
        EA, ES = self.champ(draft.get("eadc")), self.champ(draft.get("esup"))
        sp = S["support"]
        F = {}
        if A and A.get("botCarry") and self._in(A["botCarry"].get("bestSupports"), S):
            F["adcSyn"] = (A, self._lv(A["botCarry"].get("bestSupportsLv"), S))
        if J and J.get("jungle") and self._in(J["jungle"].get("bestSupports"), S):
            F["jgSyn"] = (J, self._lv(J["jungle"].get("bestSupportsLv"), S))
        if EA and EA.get("botCarry") and self._in(EA["botCarry"].get("counteredBySupports"), S):
            F["strongVsAdc"] = (EA, self._lv(EA["botCarry"].get("counteredBySupportsLv"), S))
        if ES and ES.get("support") and self._in(ES["support"].get("counters"), S):
            F["countersEs"] = (ES, self._lv(ES["support"].get("countersLv"), S))
        if EA and self._in(sp.get("adcCounters"), EA):
            F["weakIntoAdc"] = (EA, self._lv(sp.get("adcCountersLv"), EA))
        if ES and self._in(sp.get("counters"), ES):
            F["counteredByEs"] = (ES, self._lv(sp.get("countersLv"), ES))
        return F

    def tier_rank(self, S):
        t = (S["support"].get("tier") or "").strip()
        return TIERS.index(t) if t in TIERS else -1

    def score_of(self, F, S, blind):
        s = 0.0
        for k, (_c, lv) in F.items():
            s += LEVEL_WEIGHT.get(lv, 1.0) * (1 if k in POSITIVE else -1)
        base = 0
        if blind:
            base = BLIND_BASE.get((S["support"].get("blindTier") or "").strip(), 0)
        return s + base, base

    def rank(self, draft, *, blind=None, unavailable=(), pool=None, include_offmeta=False, limit=None):
        """draft: {"adc","jungle","eadc","esup"} (champId vagy név, vagy None).
        blind: None = automatikus (blind, amíg az ellenséges support ismeretlen); False/True kényszerít (support ismeretében a blind kikapcsol).
        unavailable: tiltott / lockolt hősök (nem ajánlhatók). pool: csak ezekből (saját pool). Visszaad: rendezett lista."""
        esup = self.champ(draft.get("esup"))
        eff_blind = (esup is None) if blind is None else (bool(blind) and esup is None)
        used = {norm(draft.get(k)) for k in ("adc", "jungle", "eadc", "esup") if draft.get(k)}
        used |= {norm(self.display(draft.get(k))) for k in ("adc", "jungle", "eadc", "esup") if draft.get(k)}
        gone = {norm(x) for x in unavailable}
        poolset = {norm(x) for x in pool} if pool is not None else None
        out = []
        for S in self.supports:
            keys = {norm(S["champId"]), norm(S["name"])}
            if keys & used or keys & gone:
                continue
            if S.get("offMeta") and not include_offmeta:
                continue
            if poolset is not None and not (keys & poolset):
                continue
            F = self.relations(draft, S)
            if not eff_blind and not F:
                continue
            score, base = self.score_of(F, S, eff_blind)
            r = rung(score)
            out.append({
                "champId": S["champId"], "name": S["name"].replace("*", ""), "score": score, "rung": r, "label": LADDER[r],
                "tier": (S["support"].get("tier") or "").strip(), "tierRank": self.tier_rank(S),
                "tie": self._hi.get(norm(S["champId"]), 10 ** 6), "blindTier": (S["support"].get("blindTier") or "").strip(),
                "blindBase": base if eff_blind else None, "archetype": S.get("archetype") or "", "early": (S["support"].get("earlyStrength") or "").strip(),
                "offMeta": bool(S.get("offMeta")),
                "reasons": [{"kind": k, "with": self.display(c["champId"]), "level": lv, "points": LEVEL_WEIGHT.get(lv, 1.0) * (1 if k in POSITIVE else -1)}
                            for k, (c, lv) in F.items()],
            })
        out.sort(key=lambda x: (-x["rung"], -x["tierRank"], x["tie"], x["champId"]))
        for i, x in enumerate(out):
            x["rank"] = i + 1
        return out[:limit] if limit else out

    def explain(self, draft, champ_key, *, blind=None):
        """Egy (pl. a saját lockolt) support indoklása a draftra: relációk + a blind alap; lane-terv csak az adatcsomag mezőiből."""
        S = self.champ(champ_key)
        if not S or not S.get("support"):
            return None
        esup = self.champ(draft.get("esup"))
        eff_blind = (esup is None) if blind is None else (bool(blind) and esup is None)
        F = self.relations(draft, S)
        score, base = self.score_of(F, S, eff_blind)
        sp, bc = S["support"], None
        A = self.champ(draft.get("adc"))
        return {
            "champId": S["champId"], "name": S["name"].replace("*", ""), "label": LADDER[rung(score)], "score": score, "tier": (sp.get("tier") or "").strip(),
            "blindTier": (sp.get("blindTier") or "").strip(), "blind": eff_blind, "archetype": S.get("archetype") or "",
            "early": (sp.get("earlyStrength") or "").strip(),
            "reasons": [{"kind": k, "with": self.display(c["champId"]), "level": lv, "points": LEVEL_WEIGHT.get(lv, 1.0) * (1 if k in POSITIVE else -1)}
                        for k, (c, lv) in F.items()],
            "adcStyle": ((A or {}).get("botCarry") or {}).get("synergyType") or "",
            "jungleEarly": ((self.champ(draft.get("jungle")) or {}).get("jungle") or {}).get("early") or "",
            "hasLanePlanProse": False,   # az adatcsomag nem tartalmaz gameplan-szöveget (a Coach K szövegei nincsenek benne)
        }
