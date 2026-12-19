import { describe, expect, it } from "vitest";

import { parseDeals, parseStoreDate, parseWireFeed, storeUrl } from "./xbox-news";

const FEED = `<rss><channel><title>Xbox Wire</title>
<item>
  <title>Aniversário de Halo: comunidade &#8211; Brasil</title>
  <link>https://news.xbox.com/pt-br/2026/11/16/halo/</link>
  <dc:creator><![CDATA[Bruno Izidro]]></dc:creator>
  <pubDate>Mon, 16 Nov 2026 18:00:06 +0000</pubDate>
  <category><![CDATA[Halo]]></category>
  <guid isPermaLink="false">https://news.xbox.com/pt-br/?p=1</guid>
  <content:encoded><![CDATA[<img decoding="async" src="https://xboxwire.thesourcemediaassets.com/halo.jpg" alt="">]]></content:encoded>
</item>
<item><title>Fora do Xbox</title><link>https://example.com/x</link></item>
</channel></rss>`;

describe("Novidades — Xbox Wire feed", () => {
  it("reads title, official link, date, category and the article image", () => {
    const [a, ...rest] = parseWireFeed(FEED);
    expect(rest).toHaveLength(0); // links outside news.xbox.com are dropped
    expect(a).toMatchObject({
      title: "Aniversário de Halo: comunidade – Brasil",
      url: "https://news.xbox.com/pt-br/2026/11/16/halo/",
      image: "https://xboxwire.thesourcemediaassets.com/halo.jpg",
      date: "2026-11-16T18:00:06.000Z",
      categories: ["Halo"],
      author: "Bruno Izidro",
    });
  });
});

describe("Novidades — Xbox Store deals", () => {
  it("keeps only products the store marks as discounted, with the store's own prices", () => {
    const deals = parseDeals([
      { productId: "9NBLGGH4R315", title: "Skyrim", specificPrices: { purchaseable: [{ discountPercentage: 79.99999, listPrice: 39.99, msrp: 199.95, currency: "BRL", endDateUtc: "11/20/2026 09:59:59" }] } },
      { productId: "BT5P2X999VH2", title: "Fortnite", specificPrices: { purchaseable: [{ discountPercentage: 0, listPrice: 0, msrp: 0 }] } },
    ]);
    expect(deals).toHaveLength(1);
    expect(deals[0]).toMatchObject({ price: 39.99, previousPrice: 199.95, discount: 80, endsAt: "2026-11-20T09:59:59.000Z" });
  });

  it("treats the store's far-future placeholder as 'no end date'", () => {
    expect(parseStoreDate("12/30/9998 00:00:00")).toBeNull();
  });

  it("links to the official Xbox Store page", () => {
    expect(storeUrl("9NBLGGH4R315", "The Elder Scrolls V: Skyrim")).toBe("https://www.xbox.com/pt-BR/games/store/the-elder-scrolls-v-skyrim/9NBLGGH4R315");
  });
});
