// 突風よみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、気象庁の竜巻などの突風のページ（下の SRC）に書いてあることだけ（2026-11-17 に読んだ。要点は共有フォルダ games/toppu-research.md）。
// 扱うのは「日本版改良藤田スケール（JEF）の階級」「突風の種類」「竜巻の情報」だけ。台風の強さ（台風よみ taifu-yomi）・
// 風の強さの言葉（予報ことばよみ yohou-kotoba）とは重ねない。
// 1問は、突風の風速（3秒平均）を見て JEF の階級を選ぶ（正解したら2段目「どの突風？」）か、突風のしくみの問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];
  const J = "https://www.jma.go.jp/jma/kishou/know/toppuu/";

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    toha: ["気象庁「竜巻などの激しい突風とは」", J + "tornado1-1.html"],
    jef: ["気象庁「日本版改良藤田スケール」", J + "tornado1-2-2.html"],
    fujita: ["気象庁「藤田スケール」", J + "tornado1-2.html"],
    now: ["気象庁「竜巻発生確度ナウキャスト」", J + "tornado3-1.html"],
    info: ["気象庁「竜巻注意情報」", J + "tornado3-2.html"],
    riyo: ["気象庁「竜巻発生確度ナウキャストの利用」", J + "tornado3-3.html"],
    mamoru: ["気象庁「竜巻から身を守るには」", J + "tornado4-3.html"],
  };

  // JEF の階級（風速は3秒平均。25m/s から）
  const LEVELS = ["JEF0", "JEF1", "JEF2", "JEF3", "JEF4", "JEF5"];
  const stageOf = (w) => (w < 39 ? 0 : w < 53 ? 1 : w < 67 ? 2 : w < 81 ? 3 : w < 95 ? 4 : 5);
  const RANGE = ["25〜38m/s", "39〜52m/s", "53〜66m/s", "67〜80m/s", "81〜94m/s", "95m/s以上"];

  // 2段目「どの突風？」の3つ（問いの様子で決まる）
  const GROUPS = {
    tatsumaki: { name: "竜巻", sub: "激しい渦巻き" },
    down: { name: "ダウンバースト", sub: "吹き降ろす下降気流" },
    gust: { name: "ガストフロント", sub: "流れ出す冷たい空気" },
  };
  const GRP_WHY = {
    tatsumaki: "竜巻は、積乱雲に伴う強い上昇気流でできる激しい渦巻きで、多くは漏斗状や柱状の雲を伴います。被害は幅数十〜数百m・長さ数kmに集中します。",
    down: "ダウンバーストは、積乱雲から吹き降ろす下降気流が地表にぶつかり、水平に吹き出す流れです。被害は円や楕円の形に面で広がります。",
    gust: "ガストフロントは、積乱雲の下の冷たい（重い）空気が、温かい空気の側へ流れ出してできます。広がりは数十km以上になることもあります。",
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  const MEDIA = { chosa: "突風の調査", higai: "被害のようす", joho: "竜巻の情報", shikumi: "突風のしくみ" };

  // 階級の選び肢：やさしいは3つ、ふつう・むずかしいは4つ。やさしいは答えのとなりを1つまでにする。むずかしいは答えのとなりを必ず入れる
  function distract(R, a, lv) {
    const all = LEVELS.map((_, i) => i).filter((i) => i !== a), nb = all.filter((i) => Math.abs(i - a) === 1), far = all.filter((i) => Math.abs(i - a) >= 2);
    if (lv === 0) return far.length >= 2 ? pickN(R, far, 2) : [...far, ...pickN(R, nb, 2 - far.length)];
    if (lv === 2) { const n1 = pickN(R, nb, 1); return [...n1, ...pickN(R, all.filter((i) => !n1.includes(i)), 2)]; }
    return pickN(R, all, 3);
  }
  // 様子の言い方（突風の種類ごと。種類の名前は出さない）
  const SIT = {
    tatsumaki: [
      (w) => `漏斗状の雲が見えた突風。風速は${w}m/s（3秒平均）。`,
      (w) => `柱のような雲が地面までのびた。突風の風速は${w}m/s。`,
      (w) => `渦を巻く風が、幅百mほどの帯で数kmにわたり吹いた。風速${w}m/s。`,
      (w) => `積乱雲の下に漏斗状の雲。渦巻きの風速は${w}m/s。`,
    ],
    down: [
      (w) => `積乱雲から風が吹き降ろし、地面で四方に広がった。風速は${w}m/s。`,
      (w) => `被害が円い形に広がった突風。渦はなく、風速は${w}m/s。`,
      (w) => `上から吹き降ろす風が地面にぶつかった。突風の風速${w}m/s。`,
      (w) => `楕円の形の範囲がまとめて被害を受けた。風速は${w}m/s。`,
    ],
    gust: [
      (w) => `積乱雲の下の冷たい空気が流れ出し、数十kmにわたり強い風。風速は${w}m/s。`,
      (w) => `冷たい風が前線のように広い範囲へ押し寄せた。風速${w}m/s。`,
      (w) => `重い冷たい空気が、温かい空気の側へ流れ出した。突風の風速は${w}m/s。`,
      (w) => `積乱雲から広がる冷たい空気の先で吹いた突風。風速${w}m/s。`,
    ],
  };
  function lvl(w, g) {
    const a = stageOf(w), sit = SIT[g];
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = distract(R, a, lv);
      const q = sit[si](w) + "　JEFの階級は？";
      return { type: "act", media: MEDIA.chosa, q, opts: shuffle(R, [a, ...ds]).map((i) => LEVELS[i]), ans: LEVELS[a], rev: false, v: `${si}:${ds.join(".")}` };
    };
  }
  const T = (lv, w, g, look) => {
    const a = stageOf(w);
    return { id: `w${w}${g[0]}`, lv, a, ans: LEVELS[a], grp: g, col: "chosa", name: `${w}m/s：${LEVELS[a]}`, look, key: `${LEVELS[a]}は、風速（3秒平均）が${RANGE[a]}です。`,
      why: `風速${w}m/sは${RANGE[a]}なので「${LEVELS[a]}」です。`, src: ["jef"], make: lvl(w, g) };
  };
  // しくみの問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方
  function fact(col, sit, ans, ws) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = pickN(R, ws, lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA[col], q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => ws.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, col, src, name, look, key, why, sit, ans, ws) => ({ id, lv, a: -1, ans, grp: null, col, name, look, key, why, src: [src], make: fact(col, sit, ans, ws) });
  const JW = (ans) => LEVELS.filter((x) => x !== ans);

  const KINDS = [
    // ---- やさしい ----
    T(0, 30, "gust", "39m/sに届いていません。"),
    T(0, 60, "down", "53m/sと66m/sのあいだです。"),
    T(0, 90, "tatsumaki", "81m/sと94m/sのあいだです。"),
    F("roto", 0, "shikumi", "toha", "竜巻は漏斗状の雲を伴うことが多い", "渦巻きの形を思い出します。", "竜巻は、積乱雲に伴う強い上昇気流でできる激しい渦巻きで、多くは漏斗状か柱状の雲を伴います。",
      "竜巻は、積乱雲に伴う強い上昇気流でできる激しい渦巻きです。多くの場合、漏斗状または柱状の雲を伴います。",
      ["竜巻が伴うことが多い雲の形は？", "竜巻のときに見えることが多いのは？", "積乱雲の下の竜巻。多くの場合に伴う雲は？"], "漏斗状か柱状の雲", ["うろこ状の雲", "すじ状の雲", "雲はまったく無い", "霧のような低い雲", "わた雲だけ"]),
    F("jihan", 0, "higai", "jef", "自動販売機が横転するのは JEF0", "JEFでいちばん下の階級です。", "JEF0の主な被害の例に「自動販売機が横転する」があります。",
      "JEF0（25〜38m/s）の主な被害の例は、木造住宅で目で見て分かる程度の被害や、自動販売機の横転です。",
      ["自動販売機が横転した。主な被害の例ではJEFいくつ？", "JEFの「主な被害の状況」で、自動販売機が横転するのは？", "突風で自動販売機が倒れた。どの階級の被害の例？"], "JEF0", JW("JEF0")),
    F("sanbyo", 0, "chosa", "jef", "JEFの風速は3秒平均", "どの階級も同じ長さで平均します。", "JEFの風速の範囲は、3秒平均の風速です。",
      "日本版改良藤田（JEF）スケールの風速の範囲は、どの階級も3秒平均です。",
      ["JEFスケールの風速は、何秒間の平均？", "日本版改良藤田スケールの風速の平均時間は？", "JEFの表の風速。何秒平均の値？"], "3秒平均", ["10分平均", "1時間平均", "1分平均", "1日平均", "30秒平均"]),
    // ---- ふつう ----
    T(1, 45, "gust", "39m/sと52m/sのあいだです。"),
    T(1, 35, "down", "39m/sに届いていません。"),
    T(1, 70, "tatsumaki", "67m/sと80m/sのあいだです。"),
    T(1, 100, "tatsumaki", "95m/sをこえています。"),
    T(1, 58, "down", "53m/sと66m/sのあいだです。"),
    F("keijido", 1, "higai", "jef", "軽自動車が横転するのは JEF1", "走っている鉄道車両の転覆も同じ階級です。", "JEF1の主な被害の例に、軽自動車やコンパクトカーの横転があります。",
      "JEF1（39〜52m/s）の主な被害の例は、軽自動車や普通自動車（コンパクトカー）の横転、通常走行中の鉄道車両の転覆です。",
      ["軽自動車が横転した。主な被害の例ではJEFいくつ？", "JEFの「主な被害の状況」で、軽自動車が横転するのは？", "走っている鉄道車両が転覆した。どの階級の被害の例？"], "JEF1", JW("JEF1")),
    F("wanbox", 1, "higai", "jef", "ワンボックスや大型自動車の横転は JEF2", "鉄筋コンクリートの電柱が折れるのも同じ階級です。", "JEF2の主な被害の例に、ワンボックスや大型自動車の横転があります。",
      "JEF2（53〜66m/s）の主な被害の例は、普通自動車（ワンボックス）や大型自動車の横転、鉄筋コンクリート製の電柱の折損です。",
      ["大型自動車が横転した。主な被害の例ではJEFいくつ？", "鉄筋コンクリート製の電柱が折れた。どの階級の被害の例？", "ワンボックスの車が横転した。JEFいくつの被害の例？"], "JEF2", JW("JEF2")),
    F("mokuzo", 1, "higai", "jef", "木造住宅が倒壊するのは JEF3", "家の上の部分が大きく変わります。", "JEF3の主な被害の例に、木造住宅の上部構造が著しく変形・倒壊することがあります。",
      "JEF3（67〜80m/s）の主な被害の例は、木造の住宅で上部構造が著しく変形したり、倒壊したりすることです。",
      ["木造住宅が倒壊した。主な被害の例ではJEFいくつ？", "JEFの「主な被害の状況」で、木造住宅の上部構造が倒壊するのは？", "木造の家が大きく変形して倒れた。どの階級の被害の例？"], "JEF3", JW("JEF3")),
    F("downdef", 1, "shikumi", "toha", "ダウンバーストは吹き降ろす下降気流", "上から下へ、そして横へ広がります。", "ダウンバーストは、積乱雲から吹き降ろす下降気流が地表にぶつかって水平に吹き出す流れです。",
      "ダウンバーストは、積乱雲から吹き降ろす下降気流が地表に衝突して水平に吹き出す激しい空気の流れです。広がりは数百mから10km程度です。",
      ["ダウンバーストとは、どんな風？", "積乱雲の突風「ダウンバースト」の正体は？", "ダウンバーストの説明で正しいのは？"], "積乱雲から吹き降ろす下降気流が地表にぶつかり広がる", ["地面から上へのぼる激しい渦巻き", "晴れた日に地面の暖まった空気がのぼる渦", "台風の目のまわりで強く吹きつづける風", "昼に海から陸へ向かって吹く、おだやかな海風", "山を越えて吹き下りる、乾いて暖かい風（フェーン）"]),
    F("chuui", 1, "joho", "info", "竜巻注意情報は20分後までに確度2", "竜巻発生確度ナウキャストを使います。", "竜巻注意情報は、竜巻発生確度ナウキャストで20分後の予測までに発生確度2がかかる地域に出します。",
      "竜巻注意情報は、竜巻発生確度ナウキャストで20分後の予測までに発生確度2がかかる地域に発表します（平成20年3月から）。",
      ["竜巻注意情報は、どんな地域に発表する？", "竜巻注意情報を出すきっかけは？", "竜巻注意情報の発表のしかたで正しいのは？"], "20分後までに発生確度2がかかる地域", ["1週間後までに竜巻が予想される地域", "竜巻がすでに3回起きた地域", "台風の暴風域に入った地域", "発生確度1が1日続いた地域", "震度5弱以上の地域"]),
    // ---- むずかしい ----
    T(2, 39, "down", "39m/sちょうどは JEF1 のはじまりです。"),
    T(2, 52, "gust", "52m/sちょうどは JEF1 の終わりです。"),
    T(2, 53, "down", "53m/sちょうどは JEF2 のはじまりです。"),
    T(2, 66, "tatsumaki", "66m/sちょうどは JEF2 の終わりです。"),
    T(2, 67, "tatsumaki", "67m/sちょうどは JEF3 のはじまりです。"),
    T(2, 95, "tatsumaki", "95m/sちょうどは JEF5 のはじまりです。"),
    F("f4", 2, "shikumi", "fujita", "日本ではF4以上の竜巻は観測されていない", "Fスケールの上の2つです。", "気象庁のページでは、日本ではこれまでF4以上の竜巻は観測されていないとしています。",
      "藤田（F）スケールはF0〜F5の6つです。日本では、これまでF4以上の竜巻は観測されていません。",
      ["日本でこれまで観測されていない竜巻は、Fスケールのいくつ以上？", "藤田スケールで、日本でまだ観測されていないのは？", "日本の竜巻。これまで観測されていない強さは？"], "F4以上", ["F0以上", "F1以上", "F2以上", "F3以上だけ", "F1だけ"]),
    F("fujita", 2, "shikumi", "fujita", "Fスケールは1971年に藤田哲也博士が考案", "シカゴ大学の博士です。", "藤田スケールは、1971年にシカゴ大学の藤田哲也博士が考えました。",
      "藤田（F）スケールは、1971年にシカゴ大学の藤田哲也博士が考えた、竜巻などの突風の強さの目安です。",
      ["藤田スケールを考えたのは？", "竜巻の強さの目安「Fスケール」を考えた人は？", "1971年に竜巻の強さの目安を考えた人は？"], "藤田哲也博士", ["寺田寅彦", "野口英世", "湯川秀樹", "伊能忠敬", "気象庁の初代長官"]),
    F("jef2016", 2, "chosa", "jef", "JEFは平成28年4月から使う", "平成27年12月に作られました。", "JEFスケールは平成27年12月に作られ、平成28年4月から突風の調査に使っています。",
      "日本版改良藤田（JEF）スケールは平成27年12月に作られ、平成28年4月から突風の調査に使われています。",
      ["JEFスケールを突風の調査に使い始めたのは？", "日本版改良藤田スケールはいつから使われている？", "JEFスケールの使用開始は？"], "平成28年4月", ["昭和46年4月", "平成元年4月", "平成20年3月", "令和6年4月", "令和8年5月"]),
    F("shihyo", 2, "chosa", "jef", "被害指標は31種類", "令和6年4月に船舶が加わりました。", "JEFの被害指標は30種類で始まり、令和6年4月に船舶を足して31種類になりました。",
      "藤田スケールの被害指標は9種類でしたが、JEFでは30種類に増え、令和6年4月に船舶を加えて31種類になりました。",
      ["JEFスケールの被害指標は、いま何種類？", "日本版改良藤田スケールで風速を見積もる被害指標の数は？", "令和6年4月に船舶を加えたJEFの被害指標は何種類？"], "31種類", ["6種類", "9種類", "12種類", "100種類", "3種類"]),
    F("kakudo2", 2, "joho", "now", "発生確度2の的中率は7〜14%", "見逃しを減らすぶん、外れも多い情報です。", "竜巻発生確度ナウキャストの発生確度2の的中率は7〜14%、捕捉率は50〜70%です。",
      "発生確度2は的中率7〜14%・捕捉率50〜70%、発生確度1は的中率1〜7%です。確度1以上なら竜巻の約80%をとらえます。",
      ["竜巻発生確度ナウキャストの発生確度2。的中率は？", "発生確度2が出た所で実際に竜巻が起きる割合（的中率）は？", "竜巻発生確度2の的中率にいちばん近いのは？"], "7〜14%", ["90%以上", "50〜70%", "約80%", "100%", "40〜50%"]),
    F("kakudosa", 2, "joho", "riyo", "確度1と2の差は可能性の程度", "時間の近さとはちがいます。", "発生確度1と2のちがいは可能性の程度のちがいで、時間的な切迫度ではありません。",
      "竜巻発生確度ナウキャストの発生確度1と2のちがいは、竜巻が起きる可能性の程度のちがいです。いつ起きるかの切迫度を表すものではありません。",
      ["竜巻発生確度ナウキャストの「確度1」と「確度2」のちがいは？", "発生確度2は確度1と比べて何がちがう？", "発生確度の1と2。ちがいを表しているのは？"], "竜巻が起きる可能性の程度", ["竜巻が来るまでの時間の近さ", "竜巻の風の強さ（風速）", "竜巻の大きさ（通る道の幅）", "竜巻で出る被害の件数", "いっしょに降る雨の強さ"]),
    F("meisho", 2, "joho", "info", "竜巻注意情報は令和8年5月に名前が変わった", "「気象防災速報」の1つになりました。", "竜巻注意情報は、令和8年5月に「気象防災速報（竜巻注意）」に名前が変わりました。",
      "平成20年3月から出してきた竜巻注意情報は、令和8年5月に「気象防災速報（竜巻注意/竜巻目撃）」に名前が変わりました。",
      ["令和8年5月から、竜巻注意情報は何という名前になった？", "竜巻注意情報の新しい名前は？", "いま「竜巻注意情報」にあたる情報の名前は？"], "気象防災速報（竜巻注意）", ["気象特別警報（竜巻）", "竜巻警戒レベル（レベル3）", "竜巻緊急速報（竜巻警戒）", "突風注意報（竜巻注意）", "竜巻予報（竜巻注意）"]),
    F("gustdef", 2, "shikumi", "toha", "ガストフロントは冷たい空気が流れ出す", "重い空気が軽い空気の側へ動きます。", "ガストフロントは、積乱雲の下の冷たい（重い）空気が温かい（軽い）空気の側へ流れ出してできます。",
      "ガストフロントは、積乱雲の下でできた冷たい（重い）空気の塊が、その重みで温かい（軽い）空気の側に流れ出して起きます。",
      ["ガストフロントは、どうやって起きる？", "突風「ガストフロント」のしくみは？", "ガストフロントの説明で正しいのは？"], "積乱雲の下の冷たい空気が温かい空気の側へ流れ出す", ["積乱雲の強い上昇気流で渦ができる", "晴れた日に地面で温められた空気がのぼる", "台風の中心から風が吹き出す", "海の水が温まって雲ができる", "山の上から乾いた風が吹き下りる"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "w30g|2026-11-18:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = BY[kind];
    if (!k) return null;
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2026-12-24 から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2026-12-24";
  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const TPY = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, LEVELS, RANGE, ORGS: LEVELS, MEDIA, stageOf, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = TPY; else root.TPY = TPY;
})(typeof self !== "undefined" ? self : this);
