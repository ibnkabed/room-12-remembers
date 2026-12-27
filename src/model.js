// Any model behind an OpenAI-compatible address. It always answers in JSON.

export function openModel({ url, name, key, headers = {}, extra = {} }) {
  return async function ask(system, input, tries = 3) {
    let last;
    for (let n = 0; n < tries; n++) {
      if (n) await new Promise((r) => setTimeout(r, 1500 * n));
      try {
        const reply = await fetch(url, {
          method: "POST", signal: AbortSignal.timeout(60000),
          headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}), ...headers },
          body: JSON.stringify({ model: name, temperature: 0, messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(input) }], ...extra }),
        });
        if (!reply.ok) throw new Error(`model: ${reply.status}`);
        const text = (await reply.json()).choices[0].message.content || "";
        return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      } catch (e) { last = e; }
    }
    throw last;
  };
}
