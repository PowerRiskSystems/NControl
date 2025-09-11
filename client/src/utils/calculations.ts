export const calculatePnL = (
  entryPrice: number,
  exitPrice: number,
  quantity: number,
  side: 'long' | 'short',
  commission = 0
): number => {
  const priceDirection = side === 'long' ? 1 : -1;
  return (exitPrice - entryPrice) * quantity * priceDirection - commission;
};

export const calculateWinRate = (trades: Array<{ pnl: string | null }>): number => {
  if (trades.length === 0) return 0;
  const wins = trades.filter(t => Number(t.pnl || 0) > 0).length;
  return (wins / trades.length) * 100;
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

export const formatPercentage = (value: number): string => {
  return `${value.toFixed(1)}%`;
};

export const formatDate = (date: string | Date | null | undefined): string => {
  if (!date) return 'N/A';
  
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    return 'Invalid Date';
  }
  
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dateObj);
};

export const formatDateTime = (date: string | Date | null | undefined): string => {
  if (!date) return 'N/A';
  
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    return 'Invalid Date';
  }
  
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(dateObj);
};

export const generateTagCombinations = (tags: string[]): string[][] => {
  const result: string[][] = [];
  
  for (let i = 1; i <= tags.length; i++) {
    getCombinations(tags, i, 0, [], result);
  }
  
  return result;
};

const getCombinations = (
  arr: string[],
  size: number,
  start: number,
  current: string[],
  result: string[][]
): void => {
  if (current.length === size) {
    result.push([...current]);
    return;
  }
  
  for (let i = start; i < arr.length; i++) {
    current.push(arr[i]);
    getCombinations(arr, size, i + 1, current, result);
    current.pop();
  }
};
