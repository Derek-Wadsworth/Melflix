# Profile avatars

Each folder here is a category on **My Profile**. Drop image files into a folder; MelFlix picks them up automatically.

```text
web/public/avatars/
  pokemon/
    pikachu.png
    eevee.webp
```

- Folder name = category (`pokemon` shows as **Pokemon**)
- File name = avatar name (`pikachu.png` shows as **Pikachu**)
- Supported types: `.png`, `.webp`, `.jpg`, `.jpeg`, `.svg`, `.gif`
- Square images work best. Avatars are cropped to circles, so extra side padding will be clipped.

Add another category later by creating another folder, for example `web/public/avatars/animals/`.

Refresh after adding or removing files. A production rebuild is required for Compose/Caddy.
