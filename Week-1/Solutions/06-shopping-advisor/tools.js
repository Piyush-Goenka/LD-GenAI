import { tool } from "langchain";
import * as z from "zod";
import { CATEGORIES, PRODUCT_NAMES, calculateBundle, checkStock, filterProducts, searchProduct } from "./catalog.js";

function logCall(name, args) {
  console.log(`Custom Tool Called: ${name}`, args);
}

const productNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .describe(`Store product name, e.g. one of: ${PRODUCT_NAMES.join(", ")}`);

export const searchProductTool = tool(
  async ({ productName }) => {
    logCall("search_product", { productName });
    return JSON.stringify(searchProduct(productName));
  },
  {
    name: "search_product",
    description:
      "Look up ONE product in OUR store by name: store price (INR), category, RAM and stock. " +
      "Use for questions about a specific store product.",
    schema: z.object({ productName: productNameSchema }),
  }
);

export const filterProductsTool = tool(
  async (input) => {
    logCall("filter_products", input);
    return JSON.stringify(filterProducts(input));
  },
  {
    name: "filter_products",
    description:
      "List OUR store products in a category, optionally with a maximum price (inclusive, INR) and a " +
      "minimum RAM in GB. Results include stock; products with inStock false are out of stock.",
    schema: z.object({
      category: z.string().trim().min(1).max(50).describe(`Product category: ${CATEGORIES.join(" or ")}`),
      maxPrice: z.number().nonnegative().optional().describe("Maximum store price in INR, inclusive"),
      minRamGB: z.number().int().positive().max(256).optional().describe("Minimum RAM in GB, e.g. 16"),
    }),
  }
);

export const checkStockTool = tool(
  async ({ productName }) => {
    logCall("check_stock", { productName });
    return JSON.stringify(checkStock(productName));
  },
  {
    name: "check_stock",
    description: "Check whether ONE store product is available to buy now and how many units are in stock.",
    schema: z.object({ productName: productNameSchema }),
  }
);

export const calculateBundleTool = tool(
  async (input) => {
    logCall("calculate_bundle_total", input);
    return JSON.stringify(calculateBundle(input));
  },
  {
    name: "calculate_bundle_total",
    description:
      "Calculate the combined store price of several products (with quantities) and optionally check it " +
      "against a budget. Use this instead of adding prices yourself.",
    schema: z.object({
      items: z
        .array(
          z.object({
            productName: productNameSchema,
            quantity: z.number().int().min(1).max(20).default(1).describe("How many units"),
          })
        )
        .min(1)
        .max(10),
      budget: z.number().nonnegative().optional().describe("Optional total budget in INR"),
    }),
  }
);

export const catalogTools = [searchProductTool, filterProductsTool, checkStockTool, calculateBundleTool];
