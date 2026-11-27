export function paginate_data<T>(
  data: T[],
  page: number,
  items_per_page: number,
): [T[], number] {
  const total_items = data.length;
  const total_pages = Math.ceil(total_items / items_per_page);
  const start = (page - 1) * items_per_page;
  const end = start + items_per_page;
  return [data.slice(start, end), total_pages];
}

export function filter_data<T extends Record<string, any>>(
  data: T[],
  getLocale: string,
  search_query: string,
  tags: string | null = null,
  title_key = "title",
  description_key = "description",
  tags_key = "tags",
  id_key = "id",
): T[] {
  const search = search_query ? search_query.trim().toLowerCase() : "";
  const tagSet = tags ? new Set(tags.split(".")) : new Set<string>();

  if (tagSet.size) {
    const filtered_data: T[] = [];
    const seen_ids = new Set<unknown>();

    for (const item of data) {
      const item_tags = new Set<string>(Array.isArray(item[tags_key]) ? item[tags_key] : []);
      const hasMatch = Array.from(item_tags).some((tag) => tagSet.has(tag));
      if (hasMatch) {
        const item_id = item[id_key];
        if (!seen_ids.has(item_id)) {
          filtered_data.push(item);
          seen_ids.add(item_id);
        }
      }
    }

    if (search) {
      return filtered_data.filter((item) => {
        const title = String(item[title_key]?.[getLocale] ?? "").toLowerCase();
        const description = String(item[description_key]?.[getLocale] ?? "").toLowerCase();
        return title.includes(search) || description.includes(search);
      });
    }

    return filtered_data;
  }

  if (search) {
    return data.filter((item) => {
      const title = String(item[title_key]?.[getLocale] ?? "").toLowerCase();
      const description = String(item[description_key]?.[getLocale] ?? "").toLowerCase();
      return title.includes(search) || description.includes(search);
    });
  }

  return data;
}

export function get_random_tags(data: unknown[] | null | undefined, tags_length = 10): string[] {
  if (!data || !data.length) {
    return [];
  }

  const unique_tags = new Set<string>();

  if (data[0] && typeof data[0] === "object") {
    for (const item of data as Record<string, any>[]) {
      if (Array.isArray(item.tags)) {
        for (const tag of item.tags) {
          unique_tags.add(String(tag));
        }
      }
    }
  } else if (typeof data[0] === "string") {
    for (const tag of data as string[]) {
      unique_tags.add(String(tag));
    }
  }

  const shuffled = Array.from(unique_tags);
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, tags_length);
}

export function num_to_alpha_lower(num_str: string): string {
  let result = "";
  for (const char of num_str) {
    if (/\d/.test(char)) {
      const n = Number.parseInt(char, 10);
      result += n === 0 ? "z" : String.fromCharCode(96 + n);
    } else {
      result += char;
    }
  }
  return result;
}
