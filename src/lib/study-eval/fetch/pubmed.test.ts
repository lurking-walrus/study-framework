import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPubMed } from "./pubmed";

/** Run fetchPubMed against a canned record and return the decoded title. */
async function titleFor(rawXml: string): Promise<string | undefined> {
	const xml = `<PubmedArticle><ArticleTitle>${rawXml}</ArticleTitle></PubmedArticle>`;
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(xml)),
	);
	return (await fetchPubMed("12345"))?.title;
}

describe("fetchPubMed entity decoding", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("decodes the supported named entities", async () => {
		expect(await titleFor("&quot;A&quot; &amp; B: p &lt; 0.05, n &gt; 10")).toBe(
			'"A" & B: p < 0.05, n > 10',
		);
	});

	it("decodes each entity only once", async () => {
		expect(await titleFor("&amp;lt; &amp;gt; &amp;quot; &amp;amp; &amp;#39; &amp;#x27;")).toBe(
			"&lt; &gt; &quot; &amp; &#39; &#x27;",
		);
	});

	it("replaces numeric character references with a space", async () => {
		expect(await titleFor("alpha&#945;beta&#x3b2;gamma")).toBe("alpha beta gamma");
	});

	it("strips nested tags and collapses whitespace", async () => {
		expect(await titleFor("Effect of <i>E. coli</i>\n  on   CO<sub>2</sub>")).toBe(
			"Effect of E. coli on CO 2",
		);
	});
});
