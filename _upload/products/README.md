# Product Upload Packs

Create one folder per product here. Each folder needs a `product.json` file.

Example:

```text
_upload/products/gt-series-monoblock/
  product.json
  main.jpg
  side.jpg
  detail.jpg
```

Set `"draft": true` while preparing a product. Remove it or set it to `false` when you want the product to publish.

Images listed in `product.json` can be simple file names when they are in the same upload folder. During build, they are copied to:

```text
assets/images/products/product-slug/
```
