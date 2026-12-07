import { tool } from "langchain";
import * as z from "zod";
import {
  addExpense,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
  listCategories,
} from "./expenses.js";

function logCall(name, args) {
  console.log(`Custom Tool Called: ${name}`, args ?? {});
}

/**
 * @param {{ expenses: Array<{id:number, category:string, amount:number}>, budget: number }} store
 */
export function createExpenseTools({ expenses, budget }) {
  const getTotalExpensesTool = tool(
    async () => {
      logCall("get_total_expenses");
      return JSON.stringify(getTotalExpenses(expenses));
    },
    {
      name: "get_total_expenses",
      description: "Total amount spent this month across all categories, in INR.",
      schema: z.object({}),
    }
  );

  const getCategoryExpensesTool = tool(
    async ({ category }) => {
      logCall("get_category_expenses", { category });
      return JSON.stringify(getCategoryExpenses(expenses, category));
    },
    {
      name: "get_category_expenses",
      description:
        "Amount spent this month in ONE category, in INR. Returns found: false when nothing is recorded " +
        "for that category. Use get_expense_breakdown instead to compare categories.",
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1)
          .max(50)
          .describe(`Category name, lowercase. Recorded categories: ${listCategories(expenses).join(", ")}`),
      }),
    }
  );

  const getExpenseBreakdownTool = tool(
    async () => {
      logCall("get_expense_breakdown");
      return JSON.stringify(getExpenseBreakdown(expenses));
    },
    {
      name: "get_expense_breakdown",
      description:
        "Spending grouped by category (highest first) with each category's share of the total and the " +
        "highest category. Use it to find where most money goes or to ground saving suggestions.",
      schema: z.object({}),
    }
  );

  const getBudgetStatusTool = tool(
    async ({ proposedAmount }) => {
      logCall("get_budget_status", { proposedAmount });
      return JSON.stringify(getBudgetStatus(expenses, budget, proposedAmount));
    },
    {
      name: "get_budget_status",
      description:
        "Monthly budget, total spent and remaining balance in INR. Pass proposedAmount to check whether " +
        "a planned extra purchase fits; the result then says if it is within budget or by how much it exceeds it.",
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .max(1_000_000_000)
          .optional()
          .describe("Optional amount in INR of a planned extra purchase"),
      }),
    }
  );

  // Writes require explicit permission from the request context.
  const addExpenseTool = tool(
    async ({ category, amount }, runtime) => {
      logCall("add_expense", { category, amount });
      if (runtime?.context?.allowExpenseChanges !== true) {
        console.log("add_expense refused: request did not authorize changes");
        return JSON.stringify({
          added: false,
          reason:
            "Not authorized. Nothing was changed. To record an expense, the user must resend the request " +
            'with "allowExpenseChanges": true.',
        });
      }
      const expense = addExpense(expenses, { category, amount });
      return JSON.stringify({
        added: true,
        expense,
        note: "Saved in memory only; it resets when the server restarts.",
        totals: getTotalExpenses(expenses),
      });
    },
    {
      name: "add_expense",
      description:
        "Record a NEW expense. Only use it when the user explicitly asks to add or record an expense " +
        "with a category and a positive amount in INR. Never use it for hypothetical questions.",
      schema: z.object({
        category: z.string().trim().min(1).max(50).describe("Expense category, e.g. food"),
        amount: z.number().positive().max(10_000_000).describe("Positive amount in INR"),
      }),
    }
  );

  return {
    readOnlyTools: [getTotalExpensesTool, getCategoryExpensesTool, getExpenseBreakdownTool, getBudgetStatusTool],
    addExpenseTool,
  };
}
