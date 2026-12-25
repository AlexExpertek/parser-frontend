import type { IndustryResponse } from '@/shared/api/types';

export interface FlatIndustryOption {
  value: number;
  label: string;
  depth: number;
}

const collectDescendantIds = (node: IndustryResponse, target: Set<number>): void => {
  for (const child of node.children) {
    target.add(child.id);
    collectDescendantIds(child, target);
  }
};

export const flattenIndustryOptions = (
  tree: IndustryResponse[],
  options: { excludeId?: number } = {},
): FlatIndustryOption[] => {
  const excluded = new Set<number>();
  if (options.excludeId !== undefined) {
    const stack = [...tree];
    while (stack.length > 0) {
      const node = stack.pop();
      if (!node) continue;
      if (node.id === options.excludeId) {
        excluded.add(node.id);
        collectDescendantIds(node, excluded);
      }
      stack.push(...node.children);
    }
  }

  const result: FlatIndustryOption[] = [];
  const walk = (nodes: IndustryResponse[], path: string[], depth: number): void => {
    for (const node of nodes) {
      if (excluded.has(node.id)) continue;
      const nextPath = [...path, node.name];
      result.push({ value: node.id, label: nextPath.join(' / '), depth });
      walk(node.children, nextPath, depth + 1);
    }
  };
  walk(tree, [], 0);
  return result;
};

export const findIndustry = (
  tree: IndustryResponse[],
  industryId: number,
): IndustryResponse | null => {
  for (const node of tree) {
    if (node.id === industryId) return node;
    const found = findIndustry(node.children, industryId);
    if (found) return found;
  }
  return null;
};

export const findIndustryPath = (tree: IndustryResponse[], industryId: number): number[] => {
  for (const node of tree) {
    if (node.id === industryId) return [node.id];
    const childPath = findIndustryPath(node.children, industryId);
    if (childPath.length > 0) return [node.id, ...childPath];
  }
  return [];
};

export const parseKeywords = (value: string): string[] => {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const line of value.split(/\r?\n/)) {
    const keyword = line.trim();
    if (!keyword) continue;
    const normalized = keyword.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(keyword);
  }
  return result;
};
