// Works like Netlify's storage, but forgets everything when the program stops.
export function memoryStore() {
  const records = new Map();
  let version = 0;
  return {
    records,
    writes: 0,
    beforeWrite: null, // a test can let "somebody else" save at the worst moment
    async getWithMetadata(key) {
      const found = records.get(key);
      return found ? { data: JSON.parse(found.text), etag: found.etag, metadata: {} } : null;
    },
    async setJSON(key, value, { onlyIfMatch, onlyIfNew }) {
      const action = this.beforeWrite;
      this.beforeWrite = null;
      await action?.();
      const found = records.get(key);
      if (onlyIfNew ? found : found?.etag !== onlyIfMatch) return { modified: false };
      records.set(key, { text: JSON.stringify(value), etag: `"${++version}"` });
      this.writes++;
      return { modified: true, etag: `"${version}"` };
    },
  };
}
