# Methods and audit

## Reading the audit


GET /api/summary contains file-level rows, rejected, reasons and rules. Counts of rules overlap. rows_with_blanks counts any empty field before validation. shifted_rows counts accepted rows, including those whose timestamp was reduced to the written calendar date. Birth, death, START, STOP and DATE all use the same patient offset. Missing death or STOP remains null. A stop before start or death before birth is cleared and tracked. Invalid date syntax, blank required fields, unknown references, unresolved drugs and non-finite numeric values fail closed. The private rejection and correction tables contain source, logical record number (header is 1) and a fixed reason. Exact duplicate event detection includes all source columns before projection. The first valid patient row wins.

Quality counts include mapped prescription rows, mass conversions, equivalent unit labels and separately indexed measurements. No conversion uses patient-specific assumptions. For 10834-0 multiply g/dL by ten for g/L. For 1742-6, 1920-8 and 6768-6 standardize [iU]/L to U/L in this source. For 33914-3 separate mL/min under 33914-3-unindexed from mL/min/{1.73_m2}. lab_units.json specifies the normalized units for numeric codes observed in the supplied extract. This vocabulary contains no patient rows. A new code uses its first nonempty unit and subsequent conflicts are rejected. Numeric rows with missing units are rejected. Non-numeric observations retain event metadata only. HbA1c requires %. Generic ingredients are matched by vocabulary and brand aliases. Multiple recognized ingredients can match a single prescription. Unknown products are rejected with a reason. See [the terminology references](../TERMS.md).

## Research logic and independent check

Any occurrence of 44054006 qualifies. Find the earliest metformin start across every prescription, including starts before diagnosis. Test age on that exact date. A February 29 birth reaches 18 on March 1 in a non-leap year under this convention. Require a strictly later 4548-4 measurement above 5.7%. Count each patient once. No timezone conversion.

The independent checker expects the original clean source files, not deliberately damaged test fixtures. It calculates age from raw calendar components and compares sets of pseudonyms with a second SQL query on shifted records. It checks every published stage too. The verifier never prints membership. See [the submission brief](../submission.pdf) for the one-page design, limitations and AI log.

Source: MITRE Coherent Data Set, CC BY 4.0, synthetic extract supplied by Dumroo. Changes include filtering, normalization, pseudonymization, date shifting and aggregation. https://creativecommons.org/licenses/by/4.0/
Run python report.py "PATH_TO_CSV_FOLDER" after import to refresh the offline aggregate demo.html. Open submission.html for the printable one-page brief.
