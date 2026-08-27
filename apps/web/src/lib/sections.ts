export function groupBySection<T extends { section: string | null }>(items: T[]) {
  const groups: { name: string | null; items: T[] }[] = [];

  for (const item of items) {
    const name = item.section?.trim() || null;
    const current = groups[groups.length - 1];
    if (current && current.name === name) {
      current.items.push(item);
    } else {
      groups.push({ name, items: [item] });
    }
  }

  return groups;
}
