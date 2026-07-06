# 592 Wheels

Static website for 592 Wheels, focused on custom forged wheel products.

## Preview

Open `index.html` directly, or run a simple local server from this folder:

```powershell
python -m http.server 8000
```

Then visit:

```text
http://127.0.0.1:8000/index.html
```

## Product Updates

Product data is stored in `data/products.csv`.

Product images are organized under `_upload/images/<product-folder>/`.

Run this after editing product data:

```powershell
npm run build
```

The build reads page templates from `templates/site` and generates the live HTML files.

## GitHub Updates

Only push to GitHub when the site owner explicitly says to push.

When pushing is requested, run:

```powershell
.\scripts\push-update.ps1 "Update site"
```
