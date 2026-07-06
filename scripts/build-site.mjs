import { copyFile, mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const templateRoot = path.join(root, 'templates', 'site');
const assetVersion = '20260707-fluid-mobile';
const csvDataPath = path.join(root, 'data', 'products.csv');
const jsonDataPath = path.join(root, 'data', 'products.json');
const uploadRoot = path.join(root, '_upload', 'products');
const imageUploadRoot = path.join(root, '_upload', 'images');
const productImageRoot = path.join(root, 'assets', 'images', 'products');
const inactivePages = new Set([
  'pages/collection-all.html',
  'pages/dealers.html'
]);
const comingSoonPages = new Map([
  ['pages/collection-bodykits.html', {
    title: 'Body Kits Coming Soon',
    label: 'Body Kits',
    description: 'Our body kit collection is being prepared. For now, 592 Wheels is focused on forged wheel products and custom wheel fitments.'
  }],
  ['pages/collection-carbon.html', {
    title: 'Carbon Fiber Coming Soon',
    label: 'Carbon Fiber',
    description: 'Carbon fiber parts are planned for a future release. Current live products are focused on forged wheel applications.'
  }],
  ['pages/collection-exhaust.html', {
    title: 'Exhaust Systems Coming Soon',
    label: 'Exhaust Systems',
    description: 'Performance exhaust products are not available yet. Check back later as the catalog expands beyond forged wheels.'
  }],
  ['pages/blog.html', {
    title: 'Projects Coming Soon',
    label: 'Projects',
    description: 'Project stories and vehicle showcases are being prepared. Current live pages are focused on forged wheel products.'
  }]
]);

if (!await exists(templateRoot)) {
  throw new Error(`No templates found. Create the site templates in ${path.relative(root, templateRoot)} before running the generator.`);
}

const products = await loadProducts();
const htmlFiles = (await listHtmlFiles(templateRoot))
  .filter((file) => !file.startsWith('products/'))
  .filter((file) => !file.startsWith('assets/'))
  .filter((file) => !inactivePages.has(file));
await cleanStaleProductPages(products);
await cleanInactivePages();

for (const relativePath of htmlFiles) {
  const sourcePath = path.join(templateRoot, relativePath);
  const sourceHtml = await readFile(sourcePath, 'utf8');
  const page = parsePage(sourceHtml, relativePath);

  if (relativePath === 'index.html') {
    page.content = renderHomeContent(page.content, products.filter((product) => product.category === 'wheels'));
  }

  if (relativePath === 'pages/collection-wheels.html') {
    page.content = renderCollectionPage({
      title: 'Forged Wheels Collection',
      description: 'Precision-engineered forged wheels crafted from 6061-T6 aluminum for ultimate strength and lightweight performance.',
      products: products.filter((product) => product.category === 'wheels'),
      countLabel: `${products.filter((product) => product.category === 'wheels').length} Products`
    });
  }

  if (relativePath === 'pages/forged-monoblock.html') {
    const monoblockProducts = products.filter((product) => /monoblock/i.test(product.subcategory || product.construction || ''));
    page.title = 'Monoblock Forged Wheels | 592 Wheels';
    page.description = 'Current monoblock forged wheel products from 592 Wheels.';
    page.content = renderCollectionPage({
      title: 'Monoblock Forged Wheels',
      description: 'Single-piece forged wheels currently available in the 592 Wheels catalog.',
      products: monoblockProducts,
      countLabel: `${monoblockProducts.length} Products`
    });
  }

  if (relativePath === 'pages/forged-2piece.html') {
    const comingSoon = {
      title: '2-Piece Forged Wheels Coming Soon',
      label: '2-Piece Forged',
      description: '2-piece forged wheel products are being prepared. Current live products are monoblock forged wheels.'
    };
    page.title = `${comingSoon.title} | 592 Wheels`;
    page.description = comingSoon.description;
    page.content = renderComingSoonPage(comingSoon);
  }

  if (relativePath === 'pages/forged-3piece.html') {
    const comingSoon = {
      title: '3-Piece Forged Wheels Coming Soon',
      label: '3-Piece Forged',
      description: '3-piece forged wheel products are being prepared. Current live products are monoblock forged wheels.'
    };
    page.title = `${comingSoon.title} | 592 Wheels`;
    page.description = comingSoon.description;
    page.content = renderComingSoonPage(comingSoon);
  }

  if (relativePath === 'pages/custom-caps.html') {
    const comingSoon = {
      title: 'Custom Center Caps Coming Soon',
      label: 'Custom Center Caps',
      description: 'Custom center cap ordering is being prepared. Please contact us for special requests while the page is under development.'
    };
    page.title = `${comingSoon.title} | 592 Wheels`;
    page.description = comingSoon.description;
    page.content = renderComingSoonPage(comingSoon);
  }

  if (relativePath === 'pages/collection-all.html') {
    page.content = renderCollectionPage({
      title: 'All Wheel Products',
      description: 'Explore the current 592 Wheels forged wheel catalog. Other product categories are coming soon.',
      products,
      countLabel: `${products.length} Products`
    });
  }

  if (comingSoonPages.has(relativePath)) {
    const comingSoon = comingSoonPages.get(relativePath);
    page.title = `${comingSoon.title} | 592 Wheels`;
    page.description = comingSoon.description;
    page.content = renderComingSoonPage(comingSoon);
  }

  const output = renderPage(page);
  const outputPath = path.join(root, relativePath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, output, 'utf8');
}

for (const product of products) {
  const page = {
    relativePath: `products/${product.slug}.html`,
    title: product.seoTitle || `${product.name} | 592 Wheels`,
    description: product.seoDescription || product.description || `${product.name} by 592 Wheels.`,
    content: renderProductDetail(product),
    depth: 1
  };
  const outputPath = path.join(root, page.relativePath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, renderPage(page), 'utf8');
}

console.log(`Built ${htmlFiles.length + products.length} HTML pages from ${path.relative(root, templateRoot)} and product data`);

async function cleanStaleProductPages(products) {
  const productsDir = path.join(root, 'products');
  const keep = new Set(products.map((product) => `${product.slug}.html`));

  let entries = [];
  try {
    entries = await readdir(productsDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    if (keep.has(entry.name)) continue;
    await unlink(path.join(productsDir, entry.name));
  }
}

async function cleanInactivePages() {
  for (const relativePath of inactivePages) {
    const target = path.join(root, relativePath);
    if (await exists(target)) {
      await unlink(target);
    }
  }
}

async function loadProducts() {
  const baseProducts = await loadBaseProducts();
  const uploadProducts = await loadUploadProducts();
  const merged = new Map();

  for (const product of [...baseProducts, ...uploadProducts]) {
    if (product.draft) continue;
    const normalized = normalizeProduct(product);
    merged.set(normalized.slug, normalized);
  }

  return [...merged.values()];
}

async function loadBaseProducts() {
  if (await exists(csvDataPath)) {
    return loadCsvProducts();
  }

  return JSON.parse(await readFile(jsonDataPath, 'utf8'));
}

async function loadCsvProducts() {
  const csv = await readFile(csvDataPath, 'utf8');
  const rows = parseCsv(csv);
  const products = [];

  for (const row of rows) {
    if ((row.publish || '').toLowerCase() !== 'yes') continue;

    const slug = row.slug || slugify(row.name);
    const coverImage = (row.images || '').trim();
    const product = {
      slug,
      name: row.name,
      cardName: row.cardName || row.name,
      category: row.category || 'wheels',
      subcategory: row.subcategory || 'Forged Wheels',
      price: row.price || 'Contact for Quote',
      cardPrice: row.cardPrice || row.price || 'Contact',
      badge: row.badge || '',
      description: row.description || '',
      specs: {
        Material: row.material,
        Construction: row.construction,
        Sizes: row.sizes,
        Widths: row.widths,
        Finish: row.finish,
        Weight: row.weight
      },
      features: splitList(row.features),
      images: []
    };

    product.images = await copyCsvImages({
      slug,
      imageFolder: row.imageFolder || slug,
      coverImage
    });

    products.push(product);
  }

  return products;
}

async function copyCsvImages(product) {
  const copied = [];
  const sourceDir = path.join(imageUploadRoot, product.imageFolder);
  const allImages = await listImagesInFolder(sourceDir);
  const defaultCover = findDefaultCover(allImages);
  const imageList = product.coverImage
    ? [product.coverImage, ...allImages.filter((image) => image !== product.coverImage)]
    : defaultCover
      ? [defaultCover, ...allImages.filter((image) => image !== defaultCover)]
      : allImages;
  if (!imageList.length) return copied;

  const destinationDir = path.join(productImageRoot, product.slug);
  await mkdir(destinationDir, { recursive: true });

  for (const image of imageList) {
    if (/^(https?:|data:|assets\/)/.test(image)) {
      copied.push(image);
      continue;
    }

    const source = path.join(sourceDir, image);
    if (!(await exists(source))) {
      console.warn(`Missing image for ${product.slug}: ${path.join(product.imageFolder, image)}`);
      continue;
    }

    const filename = path.basename(image);
    await copyFile(source, path.join(destinationDir, filename));
    copied.push(`assets/images/products/${product.slug}/${filename}`);
  }

  return copied;
}

function findDefaultCover(images) {
  return images.find((image) => trailingImageNumber(image) === 1) || '';
}

async function listImagesInFolder(folder) {
  let entries = [];
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch {
    return [];
  }

  return entries
    .filter((entry) => entry.isFile() && /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareImageNames);
}

function compareImageNames(a, b) {
  const aNumber = trailingImageNumber(a);
  const bNumber = trailingImageNumber(b);

  if (aNumber !== null && bNumber !== null && aNumber !== bNumber) {
    return aNumber - bNumber;
  }

  if (aNumber !== null && bNumber === null) return -1;
  if (aNumber === null && bNumber !== null) return 1;

  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function trailingImageNumber(filename) {
  const name = filename.replace(/\.[^.]+$/, '');
  const match = name.match(/([0-9]{2})$/);
  return match ? Number(match[1]) : null;
}

async function loadUploadProducts() {
  let entries = [];
  try {
    entries = await readdir(uploadRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const products = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;

    const folder = path.join(uploadRoot, entry.name);
    const jsonPath = path.join(folder, 'product.json');
    if (!(await exists(jsonPath))) continue;

    const product = JSON.parse(await readFile(jsonPath, 'utf8'));
    product.slug = product.slug || slugify(product.name || entry.name);

    if (Array.isArray(product.images)) {
      product.images = await copyUploadImages(product, folder);
    }

    products.push(product);
  }

  return products;
}

async function copyUploadImages(product, folder) {
  const copied = [];
  const destinationDir = path.join(productImageRoot, product.slug);
  await mkdir(destinationDir, { recursive: true });

  for (const image of product.images) {
    if (/^(https?:|data:|assets\/)/.test(image)) {
      copied.push(image);
      continue;
    }

    const source = path.join(folder, image);
    if (!(await exists(source))) {
      console.warn(`Missing image for ${product.slug}: ${image}`);
      continue;
    }

    const filename = path.basename(image);
    const destination = path.join(destinationDir, filename);
    await copyFile(source, destination);
    copied.push(`assets/images/products/${product.slug}/${filename}`);
  }

  return copied;
}

function normalizeProduct(product) {
  const slug = product.slug || slugify(product.name);
  return {
    category: 'wheels',
    subcategory: 'Forged Wheels',
    price: 'Contact for Quote',
    cardPrice: product.price || 'Contact',
    badge: '',
    description: '',
    specs: {},
    features: [],
    images: [],
    ...product,
    slug,
    cardName: product.cardName || product.name,
    cardPrice: product.cardPrice || product.price || 'Contact'
  };
}

function renderCollectionPage({ title, description, products, countLabel }) {
  return `<div class="breadcrumbs">
  <div class="container">
    <a href="../index.html">Home</a>
    <span class="breadcrumbs__separator">&rsaquo;</span>
    <span>${escapeHtml(title)}</span>
  </div>
</div>

<div class="page">
  <div class="container">
    <div class="page__header">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(description)}</p>
    </div>

    <div class="collection-toolbar">
      <div class="collection-toolbar__count">${escapeHtml(countLabel)}</div>
      <div class="collection-toolbar__sort">
        <label for="sort-by">Sort by:</label>
        <select id="sort-by">
          <option value="featured">Featured</option>
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="newest">Newest</option>
        </select>
      </div>
    </div>

    <div class="product-grid">
${products.map((product) => renderProductCard(product)).join('\n')}
    </div>
  </div>
</div>

${renderNewsletterCta()}`;
}

function renderHomeContent(content, products) {
  content = content
    .replaceAll('Carbon Fiber Body Kits', 'Body Kits Coming Soon')
    .replaceAll('Aerodynamic Precision in Dry Carbon', 'Body Kits Collection Coming Soon')
    .replaceAll('Premium dry carbon fiber body kits for the world\'s finest automobiles.', 'This category is being prepared. Current live products are focused on forged wheels.')
    .replaceAll('View Body Kits', 'Coming Soon')
    .replaceAll('Performance Exhaust Systems', 'Exhaust Systems Coming Soon')
    .replaceAll('Unleash the Sound of Power', 'Exhaust Collection Coming Soon')
    .replaceAll('High-performance exhaust systems crafted for the ultimate driving experience.', 'This category is being prepared. Current live products are focused on forged wheels.')
    .replaceAll('View Exhausts', 'Coming Soon');

  const collectionCards = `<!-- ========== Collection Cards ========== -->
  <section class="section">
    <div class="container">
      <div class="section__header">
        <span class="section__subtitle">Product Roadmap</span>
        <h2 class="section__title">Built Around Forged Wheels First</h2>
        <p class="section__description">The live catalog stays focused on forged wheels. Future programs remain visible, but clearly separated from products that are ready now.</p>
      </div>
      <div class="collection-grid">
        <a href="pages/collection-wheels.html" class="collection-card collection-card--active">
          <img src="assets/images/categories/forged-wheels.png" alt="Forged wheels" class="collection-card__image">
          <div class="collection-card__overlay"></div>
          <span class="collection-card__status">Available</span>
          <div class="collection-card__content">
            <h3 class="collection-card__title">Forged Wheels</h3>
            <p class="collection-card__count">Monoblock catalog live</p>
          </div>
        </a>
        <a href="pages/collection-bodykits.html" class="collection-card collection-card--soon">
          <img src="assets/images/categories/body-kits-coming-soon.png" alt="Body kits coming soon" class="collection-card__image">
          <div class="collection-card__overlay"></div>
          <span class="collection-card__status">Soon</span>
          <div class="collection-card__content">
            <h3 class="collection-card__title">Body Kits</h3>
            <p class="collection-card__count">Future program</p>
          </div>
        </a>
        <a href="pages/collection-exhaust.html" class="collection-card collection-card--soon">
          <img src="assets/images/categories/exhaust-coming-soon.png" alt="Exhaust systems coming soon" class="collection-card__image">
          <div class="collection-card__overlay"></div>
          <span class="collection-card__status">Soon</span>
          <div class="collection-card__content">
            <h3 class="collection-card__title">Exhaust Systems</h3>
            <p class="collection-card__count">Future program</p>
          </div>
        </a>
      </div>
    </div>
  </section>`;

  content = content.replace(
    /<!-- ========== Collection Cards[\s\S]*?<\/section>\s*\n\s*<div class="section-divider"><\/div>/,
    `${collectionCards}\n\n  <div class="section-divider"></div>`
  );

  content = content.replace(
    /\s*<!-- ========== Blog Preview[\s\S]*?<\/section>\s*\n\s*<div class="section-divider"><\/div>/,
    ''
  );

  content = content.replace(
    /\s*<!-- ========== Blog Section[\s\S]*?(?=<!-- ========== (?:Newsletter CTA|Homepage CTA))/,
    ''
  );

  const featured = `<!-- ========== Featured Products - Wheels ========== -->
  <section class="section">
    <div class="container">
      <div class="section__header">
        <span class="section__subtitle">Current Wheel Catalog</span>
        <h2 class="section__title">Forged Wheels Ready to View</h2>
        <p class="section__description">A clean catalog area for live wheel products. New products added through your upload flow will appear here automatically.</p>
        <div class="section__cta">
          <a href="pages/collection-wheels.html" class="btn btn--outline">View All Wheels</a>
        </div>
      </div>
      <div class="product-grid">
${products.map((product) => renderProductCard(product, '', '')).join('\n')}
      </div>
    </div>
  </section>

  <div class="section-divider"></div>`;

  return content.replace(
    /<!-- ========== Featured Products[\s\S]*?<div class="section-divider"><\/div>/,
    featured
  );
}

function renderComingSoonPage({ title, label, description }) {
  return `<div class="breadcrumbs">
  <div class="container">
    <a href="../index.html">Home</a>
    <span class="breadcrumbs__separator">&rsaquo;</span>
    <span>${escapeHtml(label)}</span>
  </div>
</div>

<section class="section">
  <div class="container">
    <div class="page__header text-center">
      <span class="section__subtitle">Coming Soon</span>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(description)}</p>
      <div class="hero__slide-cta" style="justify-content:center; margin-top:2rem;">
        <a href="collection-wheels.html" class="btn btn--primary btn--lg">View Forged Wheels</a>
        <a href="contact.html" class="btn btn--outline btn--lg">Contact Us</a>
      </div>
    </div>
  </div>
</section>

${renderNewsletterCta()}`;
}

function renderProductCard(product, linkPrefix = '../', imagePrefix = '../') {
  const image = product.images[0]
    ? imageSrc(product.images[0], imagePrefix)
    : wheelPlaceholder(product.cardName || product.name, 400);
  const badge = product.badge ? `          <span class="product-card__badge">${escapeHtml(product.badge)}</span>\n` : '';

  return `      <div class="product-card">
        <div class="product-card__image-wrapper">
${badge}          <img class="product-card__image" src="${escapeAttr(image)}" alt="${escapeAttr(product.cardName || product.name)}" loading="lazy" width="400" height="400">
        </div>
        <div class="product-card__info">
          <h3 class="product-card__title">${escapeHtml(product.cardName || product.name)}</h3>
          <span class="product-card__price">${escapeHtml(product.cardPrice || product.price)}</span>
        </div>
        <a href="${linkPrefix}products/${escapeAttr(product.slug)}.html" class="product-card__link" aria-label="View ${escapeAttr(product.cardName || product.name)}"></a>
      </div>`;
}

function renderProductDetail(product) {
  const images = product.images.length ? product.images : [];
  const mainImage = images[0]
    ? `<img src="${escapeAttr(imageSrc(images[0], '../'))}" alt="${escapeAttr(product.name)}">`
    : `<div class="placeholder-image" style="background: linear-gradient(135deg, #d0d0d0, #b0b0b0, #c8c8c8);"><span>Product Image</span></div>`;
  const thumbnails = (images.length ? images : [null, null, null, null]).slice(0, 4).map((image, index) => {
    const active = index === 0 ? ' active' : '';
    const thumb = image
      ? `<img src="${escapeAttr(imageSrc(image, '../'))}" alt="${escapeAttr(product.name)} thumbnail ${index + 1}">`
      : `<div class="placeholder-image" style="background:${['#ccc', '#bbb', '#aaa', '#999'][index] || '#bbb'};"></div>`;
    return `          <div class="product-detail__thumb${active}">${thumb}</div>`;
  }).join('\n');

  return `<div class="breadcrumbs">
  <div class="container">
    <a href="../index.html">Home</a>
    <span class="breadcrumbs__separator">&rsaquo;</span>
    <a href="../pages/collection-wheels.html">Forged Wheels</a>
    <span class="breadcrumbs__separator">&rsaquo;</span>
    <span>${escapeHtml(product.cardName || product.name)}</span>
  </div>
</div>

<section class="section section--tight">
  <div class="container">
    <div class="product-detail">
      <div class="product-detail__gallery">
        <div class="product-detail__main-image">
          ${mainImage}
        </div>
        <div class="product-detail__thumbnails">
${thumbnails}
        </div>
      </div>
      <div class="product-detail__info">
        <p class="product-detail__vendor">592 Wheels</p>
        <h1 class="product-detail__title">${escapeHtml(product.name)}</h1>
        <p class="product-detail__price">${escapeHtml(product.price)}</p>
        ${product.description ? `<p class="product-detail__description">${escapeHtml(product.description)}</p>` : ''}
        ${renderSpecs(product.specs)}
        ${renderFeatures(product.features)}
        <a href="../pages/contact.html" class="btn btn--primary btn--lg">Inquire About This Wheel</a>
      </div>
    </div>
  </div>
</section>

${renderNewsletterCta()}`;
}

function renderSpecs(specs) {
  const entries = Object.entries(specs || {}).filter(([, value]) => value);
  if (!entries.length) return '';

  return `<div class="product-detail__specs">
${entries.map(([label, value]) => `          <div class="product-detail__spec"><span class="product-detail__spec-label">${escapeHtml(label)}</span><span class="product-detail__spec-value">${escapeHtml(value)}</span></div>`).join('\n')}
        </div>`;
}

function renderFeatures(features) {
  if (!features?.length) return '';

  return `<ul class="product-detail__features">
${features.map((feature) => `          <li>${escapeHtml(feature)}</li>`).join('\n')}
        </ul>`;
}

function renderNewsletterCta() {
  return `<section class="newsletter-cta">
  <div class="container">
    <h2 class="newsletter-cta__title">Stay in the Loop</h2>
    <p class="newsletter-cta__text">Subscribe for exclusive updates, new releases, and project showcases.</p>
    <form class="newsletter-cta__form">
      <input type="email" class="newsletter-cta__input" placeholder="Enter your email address" required>
      <button type="submit" class="newsletter-cta__btn">Subscribe</button>
    </form>
  </div>
</section>`;
}

async function listHtmlFiles(baseDir, subDir = '') {
  const dir = path.join(baseDir, subDir);
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const relative = path.join(subDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listHtmlFiles(baseDir, relative));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(relative.replaceAll(path.sep, '/'));
    }
  }

  return files.sort();
}

function parsePage(html, relativePath) {
  const title = match(html, /<title>([\s\S]*?)<\/title>/i, '592 Wheels');
  const description = match(
    html,
    /<meta\s+name="description"\s+content="([^"]*)"/i,
    '592 Wheels - Premium Custom Forged Wheels Manufacturer'
  );
  const body = match(html, /<body[^>]*>([\s\S]*?)<\/body>/i, '');
  const content = extractContent(body, relativePath);

  return {
    relativePath,
    title,
    description,
    content,
    depth: relativePath.includes('/') ? 1 : 0
  };
}

function extractContent(body, relativePath) {
  let content = body
    .replace(/^[\s\S]*?<div class="mobile-menu">[\s\S]*?<\/div>\s*/i, '')
    .replace(/\s*<footer class="site-footer">[\s\S]*$/i, '')
    .trim();

  content = fixKnownRelativeLinks(content, relativePath);
  return content;
}

function fixKnownRelativeLinks(content, relativePath) {
  if (relativePath.startsWith('pages/')) {
    content = content.replaceAll('href="products/', 'href="../products/');
  }

  content = content.replace(/src="\.\.\/assets\/images\/projects\/([^"]+)"/g, (_match, fileName) => {
    const label = fileName
      .replace(/\.(jpg|jpeg|png|webp)$/i, '')
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    return `src="${projectPlaceholder(label)}"`;
  });

  return content
    .replaceAll('Worldwide shipping available 鈥?Taxes and duties included for US orders', 'Worldwide shipping available &mdash; Taxes and duties included for US orders')
    .replaceAll('閳?/span>', '&rsaquo;</span>')
    .replaceAll('鈥?/span>', '&rsaquo;</span>')
    .replaceAll(' 閳?every ', ' &mdash; every ')
    .replaceAll(' 鈥?every ', ' &mdash; every ');
}

function projectPlaceholder(label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1a1a1a"/>
      <stop offset="0.55" stop-color="#3a241b"/>
      <stop offset="1" stop-color="#101010"/>
    </linearGradient>
  </defs>
  <rect width="900" height="600" fill="url(#bg)"/>
  <circle cx="450" cy="300" r="128" fill="none" stroke="#c7512e" stroke-width="10" opacity="0.7"/>
  <circle cx="450" cy="300" r="48" fill="#c7512e" opacity="0.8"/>
  <g stroke="#f5f5f5" stroke-width="8" opacity="0.45">
    <path d="M450 172v84M450 344v84M322 300h84M494 300h84"/>
    <path d="M360 210l60 60M480 330l60 60M540 210l-60 60M420 330l-60 60"/>
  </g>
  <text x="450" y="520" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff">${escapeSvg(label)}</text>
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function wheelPlaceholder(label, size) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect fill="#2a2a2a" width="${size}" height="${size}"/>
  <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.34}" fill="none" stroke="#555" stroke-width="4"/>
  <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.11}" fill="#555"/>
  <g stroke="#555" stroke-width="5">
    <line x1="${size / 2}" y1="${size * 0.18}" x2="${size / 2}" y2="${size * 0.39}"/>
    <line x1="${size / 2}" y1="${size * 0.61}" x2="${size / 2}" y2="${size * 0.82}"/>
    <line x1="${size * 0.18}" y1="${size / 2}" x2="${size * 0.39}" y2="${size / 2}"/>
    <line x1="${size * 0.61}" y1="${size / 2}" x2="${size * 0.82}" y2="${size / 2}"/>
  </g>
  <text x="${size / 2}" y="${size * 0.9}" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="18" font-weight="700" fill="#777">${escapeSvg(label)}</text>
</svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function renderPage(page) {
  const assetPrefix = page.depth === 0 ? '' : '../';

  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#1a1a1a">
  <meta name="description" content="${escapeAttr(page.description)}">
  <title>${escapeHtml(page.title)}</title>

  <!-- Google Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">

  <!-- Stylesheet -->
  <link rel="stylesheet" href="${assetPrefix}assets/css/style.css?v=${assetVersion}">

  <!-- Favicon -->
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='0' fill='%231a1a1a'/><text x='50%25' y='55%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-weight='900' font-size='14' fill='%23c7512e'>5</text></svg>">
</head>
<body>
${renderHeader(page)}

${page.content}

${renderFooter(page)}

  <button class="back-to-top" aria-label="Back to top">&#8593;</button>

  <script src="${assetPrefix}assets/js/main.js?v=${assetVersion}"></script>
</body>
</html>
`;
}

function renderHeader(page) {
  const p = prefix(page);

  return `  <!-- ========== Announcement Bar ========== -->
  <div class="announcement-bar">
    <span class="flag-icon" aria-hidden="true"></span>
    Worldwide shipping available &mdash; Taxes and duties included for US orders
    <span class="flag-icon" aria-hidden="true"></span>
  </div>

  <!-- ========== Header ========== -->
  <header class="site-header">
    <div class="site-header__inner">
      <div class="site-header__logo">
        <a href="${p.home}">
          <span class="logo-icon">5<span style="color:#c7512e">9</span>2</span>
          592 <span class="logo-accent">Wheels</span>
        </a>
      </div>

      <button class="mobile-menu-toggle" aria-label="Toggle menu">
        <span></span>
        <span></span>
        <span></span>
      </button>

      <nav class="nav-main">
        <ul class="nav-main__list">
          <li class="nav-main__item nav-main__item--dropdown">
            <a href="${p.pages}collection-wheels.html" class="nav-main__link">Wheels</a>
            <div class="nav-main__dropdown">
              <a href="${p.pages}collection-wheels.html" class="nav-main__link">All Wheels</a>
              <a href="${p.pages}forged-monoblock.html" class="nav-main__link">Monoblock Forged</a>
              <a href="${p.pages}forged-2piece.html" class="nav-main__link">2-Piece Forged</a>
              <a href="${p.pages}forged-3piece.html" class="nav-main__link">3-Piece Forged</a>
              <a href="${p.pages}custom-design.html" class="nav-main__link">Custom Design</a>
            </div>
          </li>
          <li class="nav-main__item"><a href="${p.pages}custom-design.html" class="nav-main__link">Custom Design</a></li>
          <li class="nav-main__item"><a href="${p.pages}manufacturing.html" class="nav-main__link">Manufacturing</a></li>
          <li class="nav-main__item"><a href="${p.pages}warranty.html" class="nav-main__link">Warranty</a></li>
          <li class="nav-main__item nav-main__item--dropdown">
            <a href="#" class="nav-main__link">More</a>
            <div class="nav-main__dropdown">
              <a href="${p.pages}finishing-colors.html" class="nav-main__link">Finishing Options</a>
              <a href="${p.pages}custom-caps.html" class="nav-main__link">Custom Center Caps</a>
              <a href="${p.pages}blog.html" class="nav-main__link">Projects Roadmap</a>
              <a href="${p.pages}faq.html" class="nav-main__link">FAQ</a>
              <a href="${p.pages}about.html" class="nav-main__link">About Us</a>
              <a href="${p.pages}collection-bodykits.html" class="nav-main__link">Body Kits Soon</a>
              <a href="${p.pages}collection-carbon.html" class="nav-main__link">Carbon Fiber Soon</a>
              <a href="${p.pages}collection-exhaust.html" class="nav-main__link">Exhaust Soon</a>
            </div>
          </li>
          <li class="nav-main__item"><a href="${p.pages}contact.html" class="nav-main__link">Contact</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <!-- ========== Mobile Menu ========== -->
  <div class="mobile-menu">
    <a href="${p.pages}collection-wheels.html" class="mobile-menu__link">Wheels</a>
    <a href="${p.pages}custom-design.html" class="mobile-menu__link">Custom Design</a>
    <a href="${p.pages}manufacturing.html" class="mobile-menu__link">Manufacturing</a>
    <a href="${p.pages}finishing-colors.html" class="mobile-menu__link">Finishing Options</a>
    <a href="${p.pages}warranty.html" class="mobile-menu__link">Warranty</a>
    <a href="${p.pages}faq.html" class="mobile-menu__link">FAQ</a>
    <a href="${p.pages}about.html" class="mobile-menu__link">About Us</a>
    <a href="${p.pages}blog.html" class="mobile-menu__link mobile-menu__link--muted">Projects Roadmap</a>
    <a href="${p.pages}collection-bodykits.html" class="mobile-menu__link mobile-menu__link--muted">Body Kits Soon</a>
    <a href="${p.pages}collection-carbon.html" class="mobile-menu__link mobile-menu__link--muted">Carbon Fiber Soon</a>
    <a href="${p.pages}collection-exhaust.html" class="mobile-menu__link mobile-menu__link--muted">Exhaust Soon</a>
    <a href="${p.pages}contact.html" class="mobile-menu__link">Contact</a>
  </div>`;
}

function renderFooter(page) {
  const p = prefix(page);

  return `  <footer class="site-footer">
    <div class="container">
      <div class="site-footer__grid">
        <div>
          <h4 class="site-footer__heading">592 Wheels</h4>
          <a href="${p.pages}collection-wheels.html" class="site-footer__link">Forged Wheels</a>
          <a href="${p.pages}custom-design.html" class="site-footer__link">Custom Design</a>
          <a href="${p.pages}manufacturing.html" class="site-footer__link">Manufacturing</a>
          <a href="${p.pages}finishing-colors.html" class="site-footer__link">Finishing Options</a>
          <a href="${p.pages}warranty.html" class="site-footer__link">Warranty</a>
        </div>
        <div>
          <h4 class="site-footer__heading">Roadmap</h4>
          <a href="${p.pages}forged-monoblock.html" class="site-footer__link">Monoblock Forged</a>
          <a href="${p.pages}forged-2piece.html" class="site-footer__link">2-Piece Forged Soon</a>
          <a href="${p.pages}forged-3piece.html" class="site-footer__link">3-Piece Forged Soon</a>
          <a href="${p.pages}collection-bodykits.html" class="site-footer__link">Body Kits Soon</a>
          <a href="${p.pages}collection-exhaust.html" class="site-footer__link">Exhaust Soon</a>
        </div>
        <div>
          <h4 class="site-footer__heading">Contact</h4>
          <p class="site-footer__text">Email: info@592wheels.com</p>
          <p class="site-footer__text">WhatsApp: +1 (555) 592-WHEEL</p>
          <div class="site-footer__social">
            <a href="#" aria-label="Instagram">IG</a>
            <a href="#" aria-label="Facebook">FB</a>
            <a href="#" aria-label="YouTube">YT</a>
          </div>
        </div>
        <div>
          <h4 class="site-footer__heading">Support</h4>
          <a href="${p.pages}faq.html" class="site-footer__link">FAQ</a>
          <a href="${p.pages}about.html" class="site-footer__link">About Us</a>
          <a href="${p.pages}contact.html" class="site-footer__link">Contact Us</a>
          <a href="${p.pages}privacy.html" class="site-footer__link">Privacy Policy</a>
          <a href="${p.pages}terms.html" class="site-footer__link">Terms of Service</a>
        </div>
      </div>
      <div class="site-footer__bottom">
        <span>&copy; 2026, 592 Wheels. All rights reserved.</span>
        <div class="site-footer__bottom-links">
          <a href="${p.pages}privacy.html">Privacy Policy</a>
          <a href="${p.pages}terms.html">Terms of Service</a>
          <a href="${p.pages}refund.html">Refund Policy</a>
        </div>
      </div>
    </div>
  </footer>`;
}

function prefix(page) {
  if (page.relativePath === 'index.html') {
    return {
      home: 'index.html',
      pages: 'pages/'
    };
  }

  return {
    home: '../index.html',
    pages: '../pages/'
  };
}

function imageSrc(src, prefix = '') {
  if (/^(https?:|data:)/.test(src)) return src;
  return `${prefix}${src}`;
}

async function exists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function splitList(value) {
  return String(value || '')
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseCsv(csv) {
  const rows = [];
  let row = [];
  let value = '';
  let inQuotes = false;

  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    const next = csv[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      value += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(value);
      value = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') index += 1;
      row.push(value);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      value = '';
      continue;
    }

    value += char;
  }

  if (value || row.length) {
    row.push(value);
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  }

  const headers = rows.shift().map((header) => header.trim());
  return rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, (cells[index] || '').trim()])));
}

function match(text, pattern, fallback) {
  const result = text.match(pattern);
  return result ? result[1].trim() : fallback;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll('"', '&quot;');
}

function escapeSvg(value) {
  return escapeHtml(value).replaceAll('"', '&quot;');
}
