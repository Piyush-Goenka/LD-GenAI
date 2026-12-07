// Amounts are in INR and cover one simulated month.

export const CURRENCY = "INR";
export const MONTHLY_BUDGET = 20000;

export const STARTER_EXPENSES = Object.freeze(
  [
    { id: 1, category: "food", amount: 450 },
    { id: 2, category: "travel", amount: 1200 },
    { id: 3, category: "shopping", amount: 2500 },
    { id: 4, category: "food", amount: 800 },
    { id: 5, category: "entertainment", amount: 1500 },
    { id: 6, category: "travel", amount: 600 },
    { id: 7, category: "food", amount: 950 },
    { id: 8, category: "shopping", amount: 3000 },
    { id: 9, category: "utilities", amount: 1800 },
    { id: 10, category: "entertainment", amount: 700 },
  ].map((expense) => Object.freeze(expense))
);

// The in-memory store resets when the server restarts.
export function createExpenseStore() {
  return STARTER_EXPENSES.map((expense) => ({ ...expense }));
}

const roundMoney = (value) => Math.round(value * 100) / 100;
const roundPercent = (value) => Math.round(value * 10) / 10;

export function formatINR(amount) {
  return `${CURRENCY} ${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function normalizeCategory(category) {
  return String(category ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function sumAmounts(expenses) {
  return roundMoney(expenses.reduce((sum, expense) => sum + expense.amount, 0));
}

export function listCategories(expenses) {
  return [...new Set(expenses.map((expense) => expense.category))].sort();
}

export function getTotalExpenses(expenses) {
  const total = sumAmounts(expenses);
  return { currency: CURRENCY, total, formatted: formatINR(total), transactionCount: expenses.length };
}

export function getCategoryExpenses(expenses, category) {
  const normalized = normalizeCategory(category);
  const matching = expenses.filter((expense) => expense.category === normalized);

  if (matching.length === 0) {
    return {
      found: false,
      category: normalized,
      message: `No expenses are recorded under "${normalized}".`,
      knownCategories: listCategories(expenses),
    };
  }

  const total = sumAmounts(matching);
  return {
    found: true,
    category: normalized,
    currency: CURRENCY,
    total,
    formatted: formatINR(total),
    transactionCount: matching.length,
  };
}

export function getExpenseBreakdown(expenses) {
  const totalsByCategory = expenses.reduce((acc, expense) => {
    acc[expense.category] = roundMoney((acc[expense.category] ?? 0) + expense.amount);
    return acc;
  }, {});

  const grandTotal = sumAmounts(expenses);
  const categories = Object.entries(totalsByCategory)
    .map(([category, total]) => ({
      category,
      total,
      formatted: formatINR(total),
      sharePercent: grandTotal > 0 ? roundPercent((total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));

  const highestTotal = categories[0]?.total;
  return {
    currency: CURRENCY,
    total: grandTotal,
    formattedTotal: formatINR(grandTotal),
    categories,
    // Categories can tie for the highest amount.
    highestCategories: categories.filter((c) => c.total === highestTotal).map((c) => c.category),
  };
}

export function getBudgetStatus(expenses, budget, proposedAmount) {
  const totalSpent = sumAmounts(expenses);
  const remaining = roundMoney(budget - totalSpent);

  const status = {
    currency: CURRENCY,
    monthlyBudget: budget,
    totalSpent,
    remaining,
    percentUsed: budget > 0 ? roundPercent((totalSpent / budget) * 100) : null,
    overBudget: remaining < 0,
    formatted: {
      monthlyBudget: formatINR(budget),
      totalSpent: formatINR(totalSpent),
      remaining: formatINR(remaining),
    },
  };

  if (proposedAmount !== undefined) {
    const remainingAfterPurchase = roundMoney(remaining - proposedAmount);
    const exceedsBudgetBy = remainingAfterPurchase < 0 ? roundMoney(-remainingAfterPurchase) : 0;
    status.proposedPurchase = {
      amount: proposedAmount,
      withinBudget: remainingAfterPurchase >= 0,
      remainingAfterPurchase,
      exceedsBudgetBy,
      formatted: {
        amount: formatINR(proposedAmount),
        remainingAfterPurchase: formatINR(remainingAfterPurchase),
        exceedsBudgetBy: formatINR(exceedsBudgetBy),
      },
    };
  }

  return status;
}

export function addExpense(expenses, { category, amount }) {
  const normalized = normalizeCategory(category);
  if (!normalized) throw new Error("category must be a non-empty string");
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("amount must be a positive, finite number");
  }

  const nextId = expenses.reduce((max, expense) => Math.max(max, expense.id), 0) + 1;
  const expense = { id: nextId, category: normalized, amount: roundMoney(amount) };
  expenses.push(expense);
  return expense;
}
