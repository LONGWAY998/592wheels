# Product Images

Put product photos here. Use one folder per product.

Example:

```text
_upload/images/gt-series-monoblock/
  01.jpg
  02.jpg
  03.jpg
```

Then fill these columns in `data/products.csv`:

```text
imageFolder = gt-series-monoblock
images = 01.jpg|02.jpg|03.jpg
```

You can also leave `images` blank. The build will automatically use every image inside:

```text
_upload/images/gt-series-monoblock/
```

The cover image defaults to the file whose name ends in `01`, such as `01.jpg`, `RS10-01.jpg`, `RT88 01.jpg`, or `RT8801.jpg`. Other images are sorted by the last two digits, such as `02`, `03`, `04`.

If `images` is blank, the site will show a temporary placeholder.
