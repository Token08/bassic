import { defaultMenuItems } from "./menu-data";
import { site } from "./site";
import type { CmsContents } from "./types";

export const fallbackContents = {
  siteSettings: {
    address: site.address,
    phone: site.phone,
    email: site.email,
    hoursLabel: site.hoursLabel,
    eventHoursNote: site.eventHoursNote,
    smokingLabel: site.smokingLabel,
    chargeLabel: site.chargeLabel,
    googleMapsUrl: site.googleMapsUrl,
    directionsUrl: site.directionsUrl,
    instagramUrl: site.instagramUrl,
    facebookUrl: site.facebookUrl,
    xUrl: site.xUrl,
    onlineStoreUrl: site.onlineStoreUrl
  },
  home: {
    heroTitle: "public bar Bassic.",
    heroLead:
      "福岡は親不孝通りにあるミュージックバーです。ライヴやイベント等もお気軽にご相談ください。OPEN 20:00PM~2:00AM（イベントがある日は22:30~通常営業）",
    firstVisitLead:
      "お一人でも、ライヴ後でも会話を愉しみたい夜でも。初めてでも入りやすい、大人の隠れ家的な空間で、それぞれの夜を深めていく。\nライヴイベントのない日は通常バータイムとして、ゆったりご利用できます。",
    accessNote:
      "天神駅から徒歩約4分。WITH天神ビル5Fまで上がってください。イベント日は通常営業開始時間が変わる場合があります。"
  },
  events: [],
  menu: defaultMenuItems,
  partyPlans: [
    {
      title: "Bassic. Party Plan",
      price: "￥4,000〜 / 1名",
      body: "10名様から利用可能。貸切は25名様以上より。2時間フリードリンクと大皿料理のプランです。"
    },
    {
      title: "Live After Party",
      price: "フード ￥1,500〜 / 1名",
      body: "ライヴやイベント後の打ち上げに。キャッシュオンドリンクと人数に合わせた料理をご用意します。"
    },
    {
      title: "Rental",
      price: "平日 1H ￥10,000〜",
      body: "機材使用料込み。土日祝・祝前日は 1H ￥12,000〜。詳細はお問い合わせください。"
    }
  ],
  socialNotices: [
    {
      id: "instagram-profile",
      platform: "instagram",
      title: "Instagramで店内写真・イベント情報を更新中",
      url: "https://www.instagram.com/bassic_official/",
      description: "直近の写真、イベント告知、店内の空気感は公式Instagramで確認できます。",
      isPublished: true
    },
    {
      id: "facebook-profile",
      platform: "facebook",
      title: "Facebookでイベント投稿を確認",
      url: "https://www.facebook.com/bar.Bassic/",
      description: "ライヴ、DJ、イベント告知などをFacebookでも更新しています。",
      isPublished: true
    },
    {
      id: "x-profile",
      platform: "x",
      title: "Xでイベント告知・営業情報を確認",
      url: "https://x.com/bar_Bassic",
      description: "イベントの告知や営業のお知らせは、公式Xでご確認ください。",
      isPublished: true
    }
  ]
} satisfies Partial<CmsContents>;
