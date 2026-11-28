# Dataset removed here (deduplicated)

themeanizor v1.1.3 normally bundles the same 36,769-icon dataset as IcoLab
in this folder for its in-app icon browser. To keep the skill under the
30MB uncompressed limit, the skill stores one canonical gzipped copy at
`assets/repos/icolab/public/data/` and this duplicate was removed
(`manifest.json` kept as a marker).

Before running or building themeanizor, restore into your writable copy:

    python3 <skill>/sub-skills/uiux-app-runner-mcp/scripts/restore_icon_data.py work/themeanizor

The app works without the dataset except for the icon browser panel.
