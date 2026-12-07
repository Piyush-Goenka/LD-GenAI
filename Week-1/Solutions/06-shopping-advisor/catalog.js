// Prices and stock are fictional. Prices are in INR.

export const CURRENCY = "INR";

export const products = Object.freeze(
  [
    { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45000, stock: 8, ram: "8GB" },
    { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55000, stock: 5, ram: "16GB" },
    { id: 3, name: "MacBook Air", category: "laptop", price: 90000, stock: 3, ram: "16GB" },
    { id: 4, name: "Dell Inspiron", category: "laptop", price: 60000, stock: 0, ram: "16GB" },
    { id: 5, name: "Logitech Mouse", category: "accessories", price: 1500, stock: 20 },
    { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3500, stock: 12 },
  ].map((product) => Object.freeze(product))
);

const CATEGORY_ALIASES = {
  laptop: "laptop",
  laptops: "laptop",
  notebook: "laptop",
  notebooks: "laptop",
  accessory: "accessories",
  accessories: "accessories",
};

export const CATEGORIES = [...new Set(products.map((p) => p.category))];
export const PRODUCT_NAMES = products.map((p) => p.name);

export function formatINR(amount) {
  return `${CURRENCY} ${amount.toLocaleString("en-IN")}`;
}

export function normalizeName(name) {
  return String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function parseRamGB(ram) {
  if (typeof ram !== "string") return null;
  const match = /^\s*(\d+(?:\.\d+)?)\s*gb\s*$/i.exec(ram);
  return match ? Number(match[1]) : null;
}

function toToolProduct(product) {
  return {
    name: product.name,
    category: product.category,
    storePrice: product.price,
    formattedStorePrice: formatINR(product.price),
    ram: product.ram ?? "not applicable",
    stock: product.stock,
    inStock: product.stock > 0,
  };
}

export function findProduct(productName) {
  const query = normalizeName(productName);
  if (!query) return { status: "not_found" };

  const exact = products.find((p) => normalizeName(p.name) === query);
  if (exact) return { status: "found", product: exact };

  const partial = products.filter((p) => {
    const name = normalizeName(p.name);
    return name.includes(query) || query.includes(name);
  });
  if (partial.length === 1) return { status: "found", product: partial[0] };
  if (partial.length > 1) return { status: "ambiguous", candidates: partial };
  return { status: "not_found" };
}

function notFound(productName) {
  return {
    found: false,
    requested: productName,
    message: "This product is not in the store catalogue.",
    storeProducts: PRODUCT_NAMES,
  };
}

function ambiguous(productName, candidates) {
  return {
    found: false,
    ambiguous: true,
    requested: productName,
    message: "Several store products match this name. Ask the user which one they mean.",
    matches: candidates.map((p) => p.name),
  };
}

export function searchProduct(productName) {
  const result = findProduct(productName);
  if (result.status === "found") return { found: true, product: toToolProduct(result.product) };
  if (result.status === "ambiguous") return ambiguous(productName, result.candidates);
  return notFound(productName);
}

export function checkStock(productName) {
  const result = findProduct(productName);
  if (result.status === "ambiguous") return ambiguous(productName, result.candidates);
  if (result.status !== "found") return notFound(productName);

  const { name, stock } = result.product;
  return {
    found: true,
    name,
    stock,
    inStock: stock > 0,
    availability: stock > 0 ? `In stock (${stock} units)` : "Out of stock: not available to buy right now",
  };
}

// Include out-of-stock products so the agent can report their availability.
export function filterProducts({ category, maxPrice, minRamGB } = {}) {
  const normalizedCategory = normalizeName(category);
  const resolvedCategory = CATEGORY_ALIASES[normalizedCategory] ?? normalizedCategory;

  if (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
    return { error: "maxPrice must be a non-negative number" };
  }
  if (minRamGB !== undefined && (!Number.isFinite(minRamGB) || minRamGB <= 0)) {
    return { error: "minRamGB must be a positive number of GB" };
  }
  if (!CATEGORIES.includes(resolvedCategory)) {
    return { count: 0, products: [], message: `Unknown category "${category}".`, knownCategories: CATEGORIES };
  }

  const matches = products
    .filter((p) => p.category === resolvedCategory)
    .filter((p) => maxPrice === undefined || p.price <= maxPrice)
    .filter((p) => {
      if (minRamGB === undefined) return true;
      const ramGB = parseRamGB(p.ram);
      return ramGB !== null && ramGB >= minRamGB;
    })
    .sort((a, b) => a.price - b.price)
    .map(toToolProduct);

  return {
    criteria: { category: resolvedCategory, maxPrice: maxPrice ?? null, minRamGB: minRamGB ?? null },
    count: matches.length,
    inStockCount: matches.filter((p) => p.inStock).length,
    products: matches,
    ...(matches.length === 0 ? { message: "No store products match these criteria." } : {}),
  };
}

export function calculateBundle({ items, budget }) {
  const lines = [];
  const problems = [];

  for (const { productName, quantity = 1 } of items) {
    const result = findProduct(productName);
    if (result.status === "ambiguous") {
      problems.push(`"${productName}" is ambiguous: ${result.candidates.map((p) => p.name).join(", ")}`);
      continue;
    }
    if (result.status !== "found") {
      problems.push(`"${productName}" is not in the store catalogue`);
      continue;
    }
    const { name, price, stock } = result.product;
    lines.push({
      name,
      quantity,
      unitPrice: price,
      lineTotal: price * quantity,
      inStock: stock >= quantity,
      stock,
    });
  }

  if (problems.length) return { error: "Some products could not be resolved.", problems, storeProducts: PRODUCT_NAMES };

  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const summary = {
    currency: CURRENCY,
    items: lines,
    total,
    formattedTotal: formatINR(total),
    allInStock: lines.every((line) => line.inStock),
  };

  if (budget !== undefined) {
    const difference = budget - total;
    summary.budget = budget;
    summary.withinBudget = difference >= 0;
    summary.remainingBudget = difference >= 0 ? difference : 0;
    summary.exceedsBudgetBy = difference < 0 ? -difference : 0;
  }
  return summary;
}
