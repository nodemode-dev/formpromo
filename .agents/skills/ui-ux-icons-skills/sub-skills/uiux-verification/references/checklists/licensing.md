# Checklist · Licensing

Run whenever icons or kit assets ship in a build.

- [ ] List every icon set used (prefix + license), from the pack header,
      `icon_search.py sets`, or the report ledger.
- [ ] If Solar (`solar`, CC BY 4.0) shipped: visible credit "Solar Icons by
      480 Design" exists (about page, footer, or LICENSES file) and its
      location is recorded. If credit is impossible, Solar was replaced.
- [ ] If LobeHub AI (`lobehub`) shipped: each mark is used only to identify
      the brand it depicts (nominative use); no mark brands the product or
      implies endorsement.
- [ ] MIT / ISC sets: a LICENSES section or file names the
      sets and preserves license identity.
- [ ] The `customized` set holds LobeHub drawings (MIT, trademarks as for
      `lobehub`) and Lucide's `link` (ISC); credit them as those sets.
- [ ] Kit typography: font families referenced by tokens.css (e.g. Inter,
      JetBrains Mono) are self-hosted or linked under their own licenses;
      fallback stacks acceptable otherwise.
- [ ] Repo-derived code (kit files, background.js, icons.js) is the user's
      project output; note any third-party additions separately.
