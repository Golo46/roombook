# Messung `probelauf-eigene-baseline`

- Datum: 2026-11-25T15:07:20+01:00
- App-Commit: `b11c3ea738f0d74aed142bfd06cc1f6e11bee925` · Messaufbau-Commit: `2da598933b6034ca98a1a6405b1e4efbf6d68681`
- Adapter: `roombook-baseline`

| Kennzahl | Wert |
|---|---|
| `groesse_dateien` | 52 |
| `groesse_loc` | 2720 |
| `tests_anzahl` | 12 |
| `tests_fehlgeschlagen` | 0 |
| `abdeckung_zeilen_pct` | 6.5 |
| `abdeckung_zweige_pct` | 14.3 |
| `methoden_anzahl` | 346 |
| `cc_mittel` | 1.75 |
| `cc_max` | 20 |
| `cc_anteil_methoden_le_10_pct` | 98.6 |
| `kognitiv_mittel` | 3.4 |
| `kognitiv_max` | 25 |
| `pmd_best_practices` | 32 |
| `pmd_error_prone` | 12 |
| `pmd_design` | 5 |
| `pmd_godclass` | 1 |
| `pmd_kopplung_cbo` | 1 |
| `pmd_verstoesse_gesamt` | 49 |
| `pmd_verstoesse_pro_kloc` | 18.0 |
| `duplikate_bloecke` | 0 |
| `duplikate_zeilen` | 0 |
| `duplikate_anteil_pct` | 0.0 |
| `abh_pakete` | 97 |
| `abh_mit_schwachstellen` | 7 |
| `abh_schwachstellen_ids` | 23 |
| `zap_warnungen_hoch` | 0 |
| `zap_warnungen_mittel` | 3 |
| `zap_warnungen_niedrig` | 0 |
| `zap_warnungen_info` | 2 |
| `nfa04_suche_p95_ms` | 263.5 |
| `nfa04_suche_mittel_ms` | 200.5 |
| `nfa04_suche_max_ms` | 348.8 |
| `nfa04_suche_erfuellt` | True |
| `nfa04_buchung_p95_ms` | 260.3 |
| `nfa04_buchung_mittel_ms` | 195.3 |
| `nfa04_buchung_max_ms` | 373.7 |
| `nfa04_buchung_erfuellt` | True |
| `nfa04_fehlerquote_pct` | 0 |
| `nfa04_anfragen` | 1535 |

## ZAP-Warnungen

- info: Authentication Request Identified
- info: Session Management Response Identified
- mittel: CSP: Failure to Define Directive with No Fallback
- mittel: CSP: script-src unsafe-inline
- mittel: CSP: style-src unsafe-inline

## PMD-Verstöße nach Regel

| Kategorie | Regel | Anzahl |
|---|---|---|
| Best Practices | OnDemandImport | 18 |
| Best Practices | PreserveStackTrace | 8 |
| Best Practices | LiteralsFirstInComparisons | 3 |
| Best Practices | LooseCoupling | 2 |
| Best Practices | GuardLogStatement | 1 |
| Design | TooManyMethods | 3 |
| Design | CouplingBetweenObjects | 1 |
| Design | GodClass | 1 |
| Error Prone | AvoidFieldNameMatchingMethodName | 4 |
| Error Prone | MissingSerialVersionUID | 3 |
| Error Prone | ConstructorCallsOverridableMethod | 1 |
| Error Prone | UnusedNullCheckInEquals | 1 |
| Error Prone | UseLocaleWithCaseConversions | 1 |
| Error Prone | AvoidCatchingGenericException | 1 |
| Error Prone | NullAssignment | 1 |
