import { useEffect, useMemo, useState } from "react";

// =====================================================
// TAKIMLAR
// =====================================================
const teams = [
  "Ertuğrul Mah FK",
  "KuzeyYordu FK",
  "Cumhuriyet FK",
  "Altınova FK",
  "Muratbey FK",
  "Yedi Eylül FK"
];

// =====================================================
// FİKSTÜR GENERATOR
// =====================================================
function generateFixtures(teams) {
  const fixtures = [];
  const tempTeams = [...teams];

  // Takım sayısı tek olursa bir takım her hafta bay geçer.
  if (tempTeams.length % 2 !== 0) {
    tempTeams.push("BAY");
  }

  const teamCount = tempTeams.length;
  const totalWeeks = teamCount - 1;
  const matchesPerWeek = teamCount / 2;

  let rotatingTeams = [...tempTeams];

  // 1. DEVRE
  for (let week = 1; week <= totalWeeks; week++) {
    for (let i = 0; i < matchesPerWeek; i++) {
      let home = rotatingTeams[i];
      let away = rotatingTeams[teamCount - 1 - i];

      // İç saha/deplasman dağılımını dengeler.
      if (week % 2 === 0) {
        [home, away] = [away, home];
      }

      if (home !== "BAY" && away !== "BAY") {
        fixtures.push({
          home,
          away,
          week,
          day: `Hafta ${week}`,
          hour: 20
        });
      }
    }

    // İlk takım sabit kalır, diğerleri döner.
    const fixedTeam = rotatingTeams[0];
    const rotated = rotatingTeams.slice(1);
    rotated.unshift(rotated.pop());
    rotatingTeams = [fixedTeam, ...rotated];
  }

  // 2. DEVRE / RÖVANŞ
  const firstHalfFixtures = [...fixtures];

  firstHalfFixtures.forEach((match) => {
    fixtures.push({
      home: match.away,
      away: match.home,
      week: match.week + totalWeeks,
      day: `Hafta ${match.week + totalWeeks}`,
      hour: 20
    });
  });

  return fixtures;
}

const defaultFixtures = generateFixtures(teams);

// =====================================================
// PUAN DURUMU
// =====================================================
function calculateStandings(matches) {
  const table = {};

  teams.forEach((team) => {
    table[team] = {
      name: team,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      pts: 0
    };
  });

  matches.forEach((match) => {
    if (!match.played) return;

    const home = table[match.home];
    const away = table[match.away];

    home.played += 1;
    away.played += 1;

    home.gf += match.homeScore;
    home.ga += match.awayScore;

    away.gf += match.awayScore;
    away.ga += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.wins += 1;
      home.pts += 3;
      away.losses += 1;
    } else if (match.homeScore < match.awayScore) {
      away.wins += 1;
      away.pts += 3;
      home.losses += 1;
    } else {
      home.draws += 1;
      away.draws += 1;
      home.pts += 1;
      away.pts += 1;
    }
  });

  return Object.values(table)
    .map((team) => ({
      ...team,
      gd: team.gf - team.ga
    }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
}

// =====================================================
// FORM
// =====================================================
function getTeamForm(matches, team) {
  return matches
    .filter((match) => match.played && (match.home === team || match.away === team))
    .slice(-5)
    .map((match) => {
      const isHome = match.home === team;
      const scored = isHome ? match.homeScore : match.awayScore;
      const conceded = isHome ? match.awayScore : match.homeScore;

      if (scored > conceded) return "G";
      if (scored < conceded) return "M";
      return "B";
    });
}

// =====================================================
// GOL KRALLIĞI
// =====================================================
function calculateTopScorers(matches) {
  const scorers = {};

  matches.forEach((match) => {
    if (!match.played) return;

    (match.events || []).forEach((event) => {
      scorers[event.scorer] = (scorers[event.scorer] || 0) + 1;
    });
  });

  return Object.entries(scorers)
    .map(([name, goals]) => ({ name, goals }))
    .sort((a, b) => b.goals - a.goals);
}

// =====================================================
// KUPA
// =====================================================
function createPlayoffMatches(standings) {
  const topFour = standings.slice(0, 4);

  if (topFour.length < 4) return [];

  return [
    {
      stage: "Yarı Final",
      home: topFour[0].name,
      away: topFour[3].name,
      homeScore: "",
      awayScore: "",
      played: false
    },
    {
      stage: "Yarı Final",
      home: topFour[1].name,
      away: topFour[2].name,
      homeScore: "",
      awayScore: "",
      played: false
    }
  ];
}

function getWinner(match) {
  if (!match.played) return null;
  if (Number(match.homeScore) > Number(match.awayScore)) return match.home;
  if (Number(match.awayScore) > Number(match.homeScore)) return match.away;
  return null;
}

// =====================================================
// APP
// =====================================================
export default function App() {
  const [matches, setMatches] = useState(() => {
    const saved = localStorage.getItem("pes-league-matches-v3");

    if (saved) return JSON.parse(saved);

    return defaultFixtures.map((fixture) => ({
      ...fixture,
      homeScore: "",
      awayScore: "",
      played: false,
      events: [],
      stats: null
    }));
  });

  const [mode, setMode] = useState("league");
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [cupMatches, setCupMatches] = useState([]);
  const [currentSeason, setCurrentSeason] = useState(() => {
    return localStorage.getItem("pes-current-season") || "2026";
  });
  const [seasonArchive, setSeasonArchive] = useState(() => {
    const saved = localStorage.getItem("pes-season-archive");
    return saved ? JSON.parse(saved) : [];
  });
  const [selectedArchiveSeason, setSelectedArchiveSeason] = useState(null);
  const [news, setNews] = useState(() => {
    const saved = localStorage.getItem("pes-news-center");
    return saved ? JSON.parse(saved) : [];
  });

  const standings = useMemo(() => calculateStandings(matches), [matches]);
  const topScorers = useMemo(() => calculateTopScorers(matches), [matches]);

  const trophyCabinet = useMemo(() => {
    const cabinet = {};

    teams.forEach((team) => {
      cabinet[team] = {
        team,
        trophies: 0,
        seasons: []
      };
    });

    seasonArchive.forEach((season) => {
      if (!season.champion) return;

      if (!cabinet[season.champion]) {
        cabinet[season.champion] = {
          team: season.champion,
          trophies: 0,
          seasons: []
        };
      }

      cabinet[season.champion].trophies += 1;
      cabinet[season.champion].seasons.push(season.season);
    });

    return Object.values(cabinet).sort((a, b) => b.trophies - a.trophies || a.team.localeCompare(b.team));
  }, [seasonArchive]);

  const weeks = useMemo(() => {
    return [...new Set(matches.map((match) => match.week))];
  }, [matches]);

  const filteredMatches = useMemo(() => {
    return matches.filter((match) => match.week === selectedWeek);
  }, [matches, selectedWeek]);

  const teamMatches = useMemo(() => {
    if (!selectedTeam) return [];

    return matches.filter(
      (match) => match.home === selectedTeam || match.away === selectedTeam
    );
  }, [matches, selectedTeam]);

  useEffect(() => {
    localStorage.setItem("pes-league-matches-v3", JSON.stringify(matches));
  }, [matches]);

  useEffect(() => {
    localStorage.setItem("pes-current-season", currentSeason);
  }, [currentSeason]);

  useEffect(() => {
    localStorage.setItem("pes-season-archive", JSON.stringify(seasonArchive));
  }, [seasonArchive]);

  useEffect(() => {
    localStorage.setItem("pes-news-center", JSON.stringify(news));
  }, [news]);

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function generateMatchNews(match, homeScore, awayScore, events, stats) {
    const winner =
      homeScore > awayScore
        ? match.home
        : awayScore > homeScore
          ? match.away
          : null;

    const loser =
      winner === match.home
        ? match.away
        : winner === match.away
          ? match.home
          : null;

    const goalDifference = Math.abs(homeScore - awayScore);
    const totalGoals = homeScore + awayScore;
    const lastMinuteGoal = events.find((event) => event.minute >= 85);
    const earlyGoal = events.find((event) => event.minute <= 10);
    const redCardTotal = (stats?.redHome || 0) + (stats?.redAway || 0);
    const yellowCardTotal = (stats?.yellowHome || 0) + (stats?.yellowAway || 0);
    const shotDifference = Math.abs((stats?.shotsHome || 0) - (stats?.shotsAway || 0));

    const homeName = match.home;
    const awayName = match.away;
    const scoreText = `${homeName} ${homeScore}-${awayScore} ${awayName}`;

    const stories = [];

    if (winner) {
      stories.push({
        tag: "Galibiyet",
        headlines: [
          `✅ ${winner} haftayı 3 puanla kapattı!`,
          `🔥 ${winner} hata yapmadı!`,
          `💪 ${winner} sahadan galibiyetle ayrıldı!`,
          `🚀 ${winner} yoluna kayıpsız devam etti!`,
          `⚽ ${winner}, ${loser} engelini geçti!`
        ],
        contents: [
          `${winner}, ${loser} karşısında ${homeScore}-${awayScore} kazanarak ligde önemli bir galibiyet aldı.`,
          `${scoreText} sona eren karşılaşmada kazanan taraf ${winner} oldu. Mücadele temposuyla dikkat çekti.`,
          `${winner}, maçın kritik anlarında daha etkili taraf oldu ve ${loser} karşısında skoru almayı başardı.`,
          `${loser} direnmeye çalışsa da ${winner}, skor üstünlüğünü koruyarak sahadan mutlu ayrıldı.`
        ]
      });
    }

    if (!winner) {
      stories.push({
        tag: "Beraberlik",
        headlines: [
          `🤝 Puanlar paylaşıldı!`,
          `⚖️ Dengeli maçta kazanan çıkmadı!`,
          `🧊 İki takım da birbirini çözemedi!`,
          `📌 ${homeName} ve ${awayName} yenişemedi!`,
          `🔒 Mücadele beraberlikle tamamlandı!`
        ],
        contents: [
          `${homeName} ile ${awayName}, ${homeScore}-${awayScore} berabere kalarak haftayı birer puanla kapattı.`,
          `Karşılaşmada iki taraf da fırsatlar buldu ancak üstünlüğü kuran ekip çıkmadı.`,
          `${scoreText} sona eren mücadelede denge bozulmadı.`,
          `Taktik savaşına sahne olan maçta iki takım da sahadan puanla ayrıldı.`
        ]
      });
    }

    if (winner && goalDifference === 1) {
      stories.push({
        tag: "Kritik Galibiyet",
        headlines: [
          `⚔️ ${winner} kıl payı kazandı!`,
          `😮 Nefes kesen maç ${winner}'ın!`,
          `🫡 ${winner} zorlandı ama yıkılmadı!`,
          `🎯 Tek farkla gelen altın değerinde galibiyet!`
        ],
        contents: [
          `${winner}, büyük çekişmeye sahne olan maçta ${loser} karşısında ${homeScore}-${awayScore} kazandı.`,
          `Son düdüğe kadar heyecan düşmedi. ${winner}, kritik anlarda soğukkanlı kaldı.`,
          `${loser} maçtan kopmadı ama ${winner}, küçük farkı koruyarak 3 puana uzandı.`
        ]
      });
    }

    if (winner && goalDifference >= 3) {
      stories.push({
        tag: "Farklı Galibiyet",
        headlines: [
          `🔥 ${winner} şov yaptı!`,
          `🌪️ ${winner} sahadan fırtına gibi geçti!`,
          `💥 ${winner} farkı açtı!`,
          `😳 ${loser} ağır yara aldı!`
        ],
        contents: [
          `${winner}, ${loser} karşısında ${homeScore}-${awayScore} kazanarak haftanın en net sonuçlarından birini aldı.`,
          `Maç boyunca üstün oynayan ${winner}, skor tabelasına da ağırlığını koydu.`,
          `${loser} savunmada zor anlar yaşarken ${winner}, bulduğu fırsatları iyi değerlendirdi.`
        ]
      });
    }

    if (totalGoals >= 5) {
      stories.push({
        tag: "Gol Düellosu",
        headlines: [
          `🍿 Gol yağmuru!`,
          `🎢 Taraftarlar nefes alamadı!`,
          `⚽ Fileler durmadı!`,
          `🔥 Bol gollü gecede tempo hiç düşmedi!`
        ],
        contents: [
          `${scoreText} biten maçta iki takım da hücumda etkiliydi. Futbolseverler bol gollü bir mücadele izledi.`,
          `Savunmaların zorlandığı karşılaşmada skor tabelası sürekli değişti.`,
          `Maçın temposu ilk dakikalardan itibaren yükseldi ve goller peş peşe geldi.`
        ]
      });
    }

    if (lastMinuteGoal) {
      stories.push({
        tag: "Son Dakika",
        headlines: [
          `😱 Son dakikada büyük şok!`,
          `⏱️ Son söz ${lastMinuteGoal.scorer}'dan!`,
          `🧨 Maçın sonu olay oldu!`,
          `🚨 ${lastMinuteGoal.minute}. dakikada kader değişti!`
        ],
        contents: [
          `${lastMinuteGoal.scorer}, ${lastMinuteGoal.minute}. dakikada sahneye çıkarak maçın hikayesini değiştirdi.`,
          `Tam maç bitti denirken gelen gol, karşılaşmanın en çok konuşulan anı oldu.`,
          `Son bölümlerde artan baskı sonuç verdi ve skor ${homeScore}-${awayScore} olarak kayıtlara geçti.`
        ]
      });
    }

    if (earlyGoal) {
      stories.push({
        tag: "Hızlı Başlangıç",
        headlines: [
          `⚡ Maça hızlı giriş!`,
          `🚀 İlk dakikalarda gol geldi!`,
          `⏰ ${earlyGoal.minute}. dakikada perde açıldı!`,
          `🔥 Mücadele golle başladı!`
        ],
        contents: [
          `${earlyGoal.scorer}, henüz ${earlyGoal.minute}. dakikada golü bularak maçın temposunu erkenden yükseltti.`,
          `Erken gol, iki takımın da oyun planını değiştirdi ve karşılaşmaya hareket kattı.`,
          `İlk bölümlerde gelen gol, maçın geri kalanı için tansiyonu artırdı.`
        ]
      });
    }

    if (redCardTotal > 0) {
      stories.push({
        tag: "Olaylı Maç",
        headlines: [
          `🟥 Kartların konuşulduğu gece!`,
          `🔥 Tansiyon hiç düşmedi!`,
          `😤 Sahada sinirler gerildi!`,
          `🚨 Hakem cebine sık sık gitti!`
        ],
        contents: [
          `Karşılaşmada toplam ${redCardTotal} kırmızı kart çıktı. Mücadele sertlik dozu yüksek anlara sahne oldu.`,
          `Oyunun temposu kadar kartlar da maçın önüne geçti. Sarı kart sayısı ${yellowCardTotal} olarak kayda geçti.`,
          `İki takımın sert mücadelesi tribünleri de ekran başına kilitledi.`
        ]
      });
    }

    if (shotDifference >= 7) {
      stories.push({
        tag: "Baskılı Oyun",
        headlines: [
          `📊 İstatistiklerde büyük üstünlük!`,
          `🎯 Kaleyi ablukaya aldılar!`,
          `🧠 Oyun kontrolü tek taraftaydı!`,
          `⚽ Şutlarda dikkat çeken fark!`
        ],
        contents: [
          `Maçın istatistiklerinde şut farkı dikkat çekti. ${homeName} ${stats.shotsHome}, ${awayName} ise ${stats.shotsAway} şut çekti.`,
          `Oyunun bazı bölümlerinde baskı belirgin şekilde arttı ve kaleciler sık sık devreye girdi.`,
          `Skor kadar maçın istatistikleri de karşılaşmanın hikayesini anlattı.`
        ]
      });
    }

    const fallbackStory = {
      tag: "Maç Sonu",
      headlines: [
        `📌 ${homeName} - ${awayName} maçı tamamlandı`,
        `🎙️ Haftanın maçında son düdük çaldı`,
        `📝 ${scoreText}: Maç raporu`,
        `⚽ ${homeName} ile ${awayName} karşı karşıya geldi`
      ],
      contents: [
        `${scoreText} sona erdi. Mücadelede iki takım da dönem dönem etkili görüntü verdi.`,
        `Karşılaşma ${homeScore}-${awayScore} tamamlandı. Maçın ardından gözler puan durumuna çevrildi.`,
        `Hafta ${match.week} mücadelesinde ${homeName} ve ${awayName} sahadan ${homeScore}-${awayScore} skorla ayrıldı.`
      ]
    };

    const selectedStory = pickRandom(stories.length > 0 ? stories : [fallbackStory]);
    const headline = pickRandom(selectedStory.headlines);
    let content = pickRandom(selectedStory.contents);

    const extraSentences = [
      `Bu sonuçla ligde dengeler bir kez daha değişti.`,
      `Maç sonrası taraftarların gündeminde yine puan durumu vardı.`,
      `Teknik ekiplerin maç sonu değerlendirmeleri merak konusu oldu.`,
      `Bu karşılaşma sezonun ilerleyen haftaları için önemli bir işaret verdi.`,
      `Saha içindeki tempo, maçın skorundan daha fazlasını anlattı.`
    ];

    if (Math.random() > 0.45) {
      content += ` ${pickRandom(extraSentences)}`;
    }

    return {
      id: Date.now() + Math.random(),
      week: match.week,
      season: currentSeason,
      headline,
      content,
      tag: selectedStory.tag,
      score: scoreText,
      createdAt: new Date().toLocaleString("tr-TR")
    };
  }

  function updateScore(index, field, value) {
    setMatches((prev) =>
      prev.map((match, i) =>
        i === index
          ? {
              ...match,
              [field]: value
            }
          : match
      )
    );
  }

  function saveMatch(index) {
    const match = matches[index];
    const homeScore = Number(match.homeScore);
    const awayScore = Number(match.awayScore);

    if (match.homeScore === "" || match.awayScore === "") {
      alert("Önce iki skoru da gir kuzen.");
      return;
    }

    if (Number.isNaN(homeScore) || Number.isNaN(awayScore)) {
      alert("Skor sayı olmalı kuzen.");
      return;
    }

    const events = [];

    for (let i = 0; i < homeScore; i++) {
      events.push({
        minute: Math.floor(Math.random() * 90) + 1,
        team: "home",
        scorer: match.home
      });
    }

    for (let i = 0; i < awayScore; i++) {
      events.push({
        minute: Math.floor(Math.random() * 90) + 1,
        team: "away",
        scorer: match.away
      });
    }

    events.sort((a, b) => a.minute - b.minute);

    const homePossession = 45 + Math.floor(Math.random() * 16);

    const stats = {
      possessionHome: homePossession,
      possessionAway: 100 - homePossession,
      shotsHome: homeScore + Math.floor(Math.random() * 10) + 3,
      shotsAway: awayScore + Math.floor(Math.random() * 10) + 3,
      targetHome: homeScore + Math.floor(Math.random() * 5),
      targetAway: awayScore + Math.floor(Math.random() * 5),
      yellowHome: Math.floor(Math.random() * 4),
      yellowAway: Math.floor(Math.random() * 4),
      redHome: Math.random() > 0.85 ? 1 : 0,
      redAway: Math.random() > 0.85 ? 1 : 0
    };

    const article = generateMatchNews(match, homeScore, awayScore, events, stats);
    setNews((prev) => [article, ...prev.filter((item) => item.score !== article.score)]);

    setMatches((prev) =>
      prev.map((m, i) =>
        i === index
          ? {
              ...m,
              homeScore,
              awayScore,
              played: true,
              events,
              stats
            }
          : m
      )
    );
  }

  function startCup() {
    setCupMatches(createPlayoffMatches(standings));
    setMode("cup");
  }

  function updateCupScore(index, field, value) {
    setCupMatches((prev) =>
      prev.map((match, i) =>
        i === index
          ? {
              ...match,
              [field]: value
            }
          : match
      )
    );
  }

  function saveCupMatch(index) {
    const match = cupMatches[index];

    if (match.homeScore === "" || match.awayScore === "") {
      alert("Playoff maçında iki skoru da gir kuzen.");
      return;
    }

    const homeScore = Number(match.homeScore);
    const awayScore = Number(match.awayScore);

    if (Number.isNaN(homeScore) || Number.isNaN(awayScore)) {
      alert("Skor sayı olmalı kuzen.");
      return;
    }

    if (homeScore === awayScore) {
      alert("Playoff maçında beraberlik olmaz kuzen. Uzatma/penaltı sonucunu gir.");
      return;
    }

    setCupMatches((prev) => {
      const updated = prev.map((m, i) =>
        i === index
          ? {
              ...m,
              homeScore,
              awayScore,
              played: true
            }
          : m
      );

      const semiFinals = updated.filter((m) => m.stage === "Yarı Final");
      const finalExists = updated.some((m) => m.stage === "Final");
      const semiFinalsDone = semiFinals.length === 2 && semiFinals.every((m) => m.played);

      if (semiFinalsDone && !finalExists) {
        const finalistOne = getWinner(semiFinals[0]);
        const finalistTwo = getWinner(semiFinals[1]);

        if (finalistOne && finalistTwo) {
          updated.push({
            stage: "Final",
            home: finalistOne,
            away: finalistTwo,
            homeScore: "",
            awayScore: "",
            played: false
          });
        }
      }

      return updated;
    });
  }

  function getPlayoffChampion() {
    const final = cupMatches.find((match) => match.stage === "Final" && match.played);
    return final ? getWinner(final) : null;
  }

  function resetSeason() {
    const ok = confirm("Sezonu sıfırlamak istiyor musun kuzen?");
    if (!ok) return;

    const freshMatches = defaultFixtures.map((fixture) => ({
      ...fixture,
      homeScore: "",
      awayScore: "",
      played: false,
      events: [],
      stats: null
    }));

    setMatches(freshMatches);
    setSelectedWeek(1);
    setSelectedTeam(null);
    setSelectedMatch(null);
    setNews([]);
    localStorage.removeItem("pes-news-center");
    localStorage.removeItem("pes-league-matches");
    localStorage.removeItem("pes-league-matches-v2");
    localStorage.removeItem("pes-league-matches-v3");
  }

  function finishSeason() {
    const playedMatches = matches.filter((match) => match.played);

    if (playedMatches.length !== matches.length) {
      const ok = confirm("Tüm maçlar oynanmadı kuzen. Yine de sezonu arşive kaydedelim mi?");
      if (!ok) return;
    }

    const playoffChampion = getPlayoffChampion();
    const champion = playoffChampion || standings[0]?.name || "Bilinmiyor";
    const topScorer = topScorers[0]?.name || "Gol kralı yok";

    const archiveItem = {
      id: Date.now(),
      season: currentSeason,
      champion,
      topScorer,
      standings,
      topScorers,
      matches,
      savedAt: new Date().toLocaleDateString("tr-TR")
    };

    setSeasonArchive((prev) => [archiveItem, ...prev]);

    const nextSeason = String(Number(currentSeason) + 1);
    setCurrentSeason(nextSeason);

    const freshMatches = defaultFixtures.map((fixture) => ({
      ...fixture,
      homeScore: "",
      awayScore: "",
      played: false,
      events: [],
      stats: null
    }));

    setMatches(freshMatches);
    setSelectedWeek(1);
    setSelectedTeam(null);
    setSelectedMatch(null);
    setNews([]);
    localStorage.removeItem("pes-news-center");
    setMode("archive");
  }

  function openMatch(match) {
    setSelectedMatch(match);
  }

  function getRealIndex(match) {
    return matches.findIndex(
      (m) => m.home === match.home && m.away === match.away && m.week === match.week
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-6">
      <div className="max-w-7xl mx-auto">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-4xl font-black">⚽ Mahalle Ligi Pro</h1>
            <p className="text-zinc-400 mt-1">{currentSeason} Sezonu • PES ligi, fikstür, puan durumu, kupa ve maç merkezi</p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setMode("league")}
              className={`px-4 py-2 rounded-xl font-bold ${mode === "league" ? "bg-blue-600" : "bg-zinc-800"}`}
            >
              Lig
            </button>

            <button
              onClick={startCup}
              className={`px-4 py-2 rounded-xl font-bold ${mode === "cup" ? "bg-yellow-600 text-black" : "bg-zinc-800"}`}
            >
              Playoff
            </button>

            <button
              onClick={() => setMode("archive")}
              className={`px-4 py-2 rounded-xl font-bold ${mode === "archive" ? "bg-purple-600" : "bg-zinc-800"}`}
            >
              Eski Sezonlar
            </button>

            <button
              onClick={finishSeason}
              className="px-4 py-2 rounded-xl font-bold bg-emerald-600"
            >
              Sezonu Bitir
            </button>

            <button
              onClick={resetSeason}
              className="px-4 py-2 rounded-xl font-bold bg-red-600"
            >
              Sezonu Sıfırla
            </button>
          </div>
        </div>

        {/* TEAM FILTER */}
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl mb-6">
          <h2 className="font-bold mb-3">🏟️ Takım Sayfası</h2>
          <div className="flex gap-2 flex-wrap">
            {teams.map((team) => (
              <button
                key={team}
                onClick={() => setSelectedTeam(team)}
                className={`px-3 py-2 rounded-xl ${selectedTeam === team ? "bg-emerald-600" : "bg-zinc-800"}`}
              >
                {team}
              </button>
            ))}

            <button
              onClick={() => setSelectedTeam(null)}
              className="px-3 py-2 rounded-xl bg-zinc-700"
            >
              Tümünü Göster
            </button>
          </div>
        </div>

        {/* TROPHY CABINET */}
        <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-black">🏆 Kupa Dolabı</h2>
            <span className="text-xs bg-zinc-800 px-2 py-1 rounded-full text-zinc-400">
              Arşivlenen sezonlara göre
            </span>
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            {trophyCabinet.map((item) => (
              <div key={item.team} className="bg-zinc-800 rounded-2xl p-4 border border-zinc-700">
                <div className="flex justify-between items-start gap-3">
                  <h3 className="font-black">{item.team}</h3>
                  <span className="text-yellow-400 font-black text-xl">{item.trophies}</span>
                </div>

                <p className="text-xs text-zinc-400 mt-2">
                  {item.trophies === 0
                    ? "Henüz kupa yok"
                    : `Kupalar: ${item.seasons.join(", ")}`}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* SELECTED TEAM VIEW */}
        {selectedTeam && (
          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl mb-6">
            <h2 className="text-2xl font-black mb-4">🏟️ {selectedTeam}</h2>

            <div className="grid gap-2">
              {teamMatches.map((match, i) => (
                <div key={i} className="flex justify-between border-b border-zinc-800 py-2">
                  <span>{match.day} — {match.home} vs {match.away}</span>
                  <span className="font-bold">
                    {match.played ? `${match.homeScore} - ${match.awayScore}` : "Oynanmadı"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LEAGUE MODE */}
        {mode === "league" && (
          <>
            {/* WEEK FILTER */}
            <div className="flex gap-2 flex-wrap mb-6">
              {weeks.map((week) => (
                <button
                  key={week}
                  onClick={() => setSelectedWeek(week)}
                  className={`px-4 py-2 rounded-xl font-bold ${selectedWeek === week ? "bg-blue-600" : "bg-zinc-800"}`}
                >
                  Hafta {week}
                </button>
              ))}
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {/* MATCH CENTER */}
              <div className="lg:col-span-2 space-y-4">
                <h2 className="text-2xl font-black">📅 Hafta {selectedWeek} Maçları</h2>

                {filteredMatches.map((match) => {
                  const realIndex = getRealIndex(match);

                  return (
                    <div
                      key={`${match.home}-${match.away}-${match.week}`}
                      className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl"
                    >
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                          <p className="text-zinc-400 text-sm">{match.day} • {match.hour}:00</p>
                          <h3 className="text-xl font-black mt-1">
                            {match.home} <span className="text-zinc-500">vs</span> {match.away}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            value={matches[realIndex].homeScore}
                            onChange={(e) => updateScore(realIndex, "homeScore", e.target.value)}
                            className="w-16 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-center py-2"
                          />

                          <span className="font-black">-</span>

                          <input
                            type="number"
                            min="0"
                            value={matches[realIndex].awayScore}
                            onChange={(e) => updateScore(realIndex, "awayScore", e.target.value)}
                            className="w-16 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-center py-2"
                          />

                          <button
                            onClick={() => saveMatch(realIndex)}
                            className="bg-green-600 px-4 py-2 rounded-xl font-bold"
                          >
                            Kaydet
                          </button>

                          <button
                            onClick={() => openMatch(matches[realIndex])}
                            className="bg-zinc-700 px-4 py-2 rounded-xl font-bold"
                          >
                            Detay
                          </button>
                        </div>
                      </div>

                      {match.played && (
                        <div className="mt-4 bg-zinc-800 rounded-xl p-3 flex justify-between">
                          <span className="text-zinc-400">Maç Sonu</span>
                          <span className="text-2xl font-black">
                            {match.homeScore} - {match.awayScore}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* SIDEBAR */}
              <div className="space-y-6">
                {/* NEWS CENTER */}
                <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-black">📰 Haber Merkezi</h2>
                    <span className="text-xs bg-zinc-800 px-2 py-1 rounded-full text-zinc-400">
                      {news.length} haber
                    </span>
                  </div>

                  {news.length === 0 && (
                    <p className="text-zinc-500">
                      Maç kaydedince otomatik haber düşecek kuzen.
                    </p>
                  )}

                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {news.map((article) => (
                      <div
                        key={article.id}
                        className="bg-zinc-800 rounded-2xl p-4 border border-zinc-700"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs bg-blue-600 px-2 py-1 rounded-full font-bold">
                            {article.tag}
                          </span>

                          <span className="text-[10px] text-zinc-500">
                            {article.createdAt}
                          </span>
                        </div>

                        <h3 className="font-black text-lg leading-tight">
                          {article.headline}
                        </h3>

                        <p className="text-sm text-zinc-400 mt-1">
                          {article.score}
                        </p>

                        <p className="text-zinc-300 mt-3 text-sm leading-relaxed">
                          {article.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* STANDINGS */}
                <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
                  <h2 className="text-2xl font-black mb-4">🏆 Puan Durumu</h2>

                  <div className="space-y-2">
                    {standings.map((team, index) => {
                      const form = getTeamForm(matches, team.name);

                      return (
                        <div key={team.name} className="border-b border-zinc-800 pb-2">
                          <div className="flex justify-between">
                            <span className="font-bold">{index + 1}. {team.name}</span>
                            <span className="text-yellow-400 font-black">{team.pts} P</span>
                          </div>

                          <div className="text-xs text-zinc-400 mt-1">
                            O:{team.played} G:{team.wins} B:{team.draws} M:{team.losses} AV:{team.gd}
                          </div>

                          <div className="flex gap-1 mt-2">
                            {form.length === 0 && <span className="text-xs text-zinc-500">Form yok</span>}
                            {form.map((result, i) => (
                              <span
                                key={i}
                                className={`text-xs w-6 h-6 flex items-center justify-center rounded-full font-bold ${
                                  result === "G"
                                    ? "bg-green-600"
                                    : result === "B"
                                      ? "bg-yellow-600 text-black"
                                      : "bg-red-600"
                                }`}
                              >
                                {result}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* TOP SCORERS */}
                <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
                  <h2 className="text-2xl font-black mb-4">⚽ Gol Krallığı</h2>

                  {topScorers.length === 0 && (
                    <p className="text-zinc-500">Henüz gol yok.</p>
                  )}

                  {topScorers.map((player, index) => (
                    <div key={player.name} className="flex justify-between border-b border-zinc-800 py-2">
                      <span>{index + 1}. {player.name}</span>
                      <span className="font-black text-green-400">{player.goals}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* CUP MODE */}
        {mode === "archive" && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
              <h2 className="text-3xl font-black mb-5">📚 Eski Sezonlar</h2>

              {seasonArchive.length === 0 && (
                <p className="text-zinc-500">Henüz arşivlenmiş sezon yok kuzen.</p>
              )}

              <div className="space-y-3">
                {seasonArchive.map((season) => (
                  <button
                    key={season.id}
                    onClick={() => setSelectedArchiveSeason(season)}
                    className={`w-full text-left p-4 rounded-2xl border ${
                      selectedArchiveSeason?.id === season.id
                        ? "bg-purple-600 border-purple-400"
                        : "bg-zinc-800 border-zinc-700"
                    }`}
                  >
                    <h3 className="text-xl font-black">{season.season} Sezonu</h3>
                    <p className="text-sm mt-1">🏆 Şampiyon: {season.champion}</p>
                    <p className="text-sm">⚽ Gol Kralı: {season.topScorer}</p>
                    <p className="text-xs text-zinc-400 mt-2">Kaydedildi: {season.savedAt}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
              {!selectedArchiveSeason && (
                <p className="text-zinc-500">Detay görmek için soldan sezon seç kuzen.</p>
              )}

              {selectedArchiveSeason && (
                <div>
                  <h2 className="text-3xl font-black mb-2">{selectedArchiveSeason.season} Sezonu</h2>
                  <div className="grid md:grid-cols-2 gap-4 mb-6">
                    <div className="bg-zinc-800 rounded-2xl p-4">
                      <p className="text-zinc-400">Şampiyon</p>
                      <h3 className="text-2xl font-black text-yellow-400">🏆 {selectedArchiveSeason.champion}</h3>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-4">
                      <p className="text-zinc-400">Gol Kralı</p>
                      <h3 className="text-2xl font-black text-green-400">⚽ {selectedArchiveSeason.topScorer}</h3>
                    </div>
                  </div>

                  <h3 className="text-2xl font-black mb-3">🏆 Puan Durumu</h3>
                  <div className="space-y-2 mb-8">
                    {selectedArchiveSeason.standings.map((team, index) => (
                      <div key={team.name} className="flex justify-between bg-zinc-800 rounded-xl p-3">
                        <span>{index + 1}. {team.name}</span>
                        <span className="font-black text-yellow-400">{team.pts} P | AV:{team.gd}</span>
                      </div>
                    ))}
                  </div>

                  <h3 className="text-2xl font-black mb-3">⚽ Gol Krallığı</h3>
                  <div className="space-y-2 mb-8">
                    {selectedArchiveSeason.topScorers.length === 0 && (
                      <p className="text-zinc-500">Gol kralı verisi yok.</p>
                    )}

                    {selectedArchiveSeason.topScorers.map((player, index) => (
                      <div key={player.name} className="flex justify-between bg-zinc-800 rounded-xl p-3">
                        <span>{index + 1}. {player.name}</span>
                        <span className="font-black text-green-400">{player.goals} gol</span>
                      </div>
                    ))}
                  </div>

                  <h3 className="text-2xl font-black mb-3">📅 Maç Geçmişi</h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-2">
                    {selectedArchiveSeason.matches.map((match, index) => (
                      <div key={index} className="flex justify-between bg-zinc-800 rounded-xl p-3">
                        <span>{match.day} — {match.home} vs {match.away}</span>
                        <span className="font-black">
                          {match.played ? `${match.homeScore} - ${match.awayScore}` : "Oynanmadı"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {mode === "cup" && (
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
            <h2 className="text-3xl font-black mb-2">🏆 Sezon Finali Playoff</h2>
            <p className="text-zinc-400 mb-5">Ligi ilk 4 bitiren takım playoff oynar. Eşleşme: 1-4 ve 2-3.</p>

            {cupMatches.length === 0 && (
              <p className="text-zinc-500">Playoff başlatmak için üstteki Playoff butonuna bas.</p>
            )}

            {getPlayoffChampion() && (
              <div className="bg-yellow-500 text-black p-5 rounded-2xl mb-5">
                <p className="font-bold">Sezon Şampiyonu</p>
                <h3 className="text-3xl font-black">🏆 {getPlayoffChampion()}</h3>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {cupMatches.map((match, index) => (
                <div key={index} className="bg-zinc-800 p-5 rounded-2xl border border-zinc-700">
                  <p className="text-yellow-400 font-bold mb-2">{match.stage}</p>
                  <h3 className="text-xl font-black mb-4">{match.home} vs {match.away}</h3>

                  <div className="flex items-center gap-2 mb-4">
                    <input
                      type="number"
                      min="0"
                      value={match.homeScore}
                      onChange={(e) => updateCupScore(index, "homeScore", e.target.value)}
                      className="w-16 bg-zinc-900 border border-zinc-700 rounded-xl text-white text-center py-2"
                    />

                    <span className="font-black">-</span>

                    <input
                      type="number"
                      min="0"
                      value={match.awayScore}
                      onChange={(e) => updateCupScore(index, "awayScore", e.target.value)}
                      className="w-16 bg-zinc-900 border border-zinc-700 rounded-xl text-white text-center py-2"
                    />

                    <button
                      onClick={() => saveCupMatch(index)}
                      className="bg-green-600 px-4 py-2 rounded-xl font-bold"
                    >
                      Kaydet
                    </button>
                  </div>

                  {match.played && (
                    <div className="bg-zinc-900 rounded-xl p-3">
                      <p className="text-zinc-400">Kazanan</p>
                      <p className="text-2xl font-black text-green-400">{getWinner(match)}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MATCH DETAIL MODAL */}
      {selectedMatch && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-3xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start gap-4 mb-5">
              <div>
                <p className="text-zinc-400">{selectedMatch.day}</p>
                <h2 className="text-3xl font-black">
                  {selectedMatch.home} {selectedMatch.played ? selectedMatch.homeScore : ""} - {selectedMatch.played ? selectedMatch.awayScore : ""} {selectedMatch.away}
                </h2>
              </div>

              <button
                onClick={() => setSelectedMatch(null)}
                className="bg-red-600 px-4 py-2 rounded-xl font-bold"
              >
                Kapat
              </button>
            </div>

            {!selectedMatch.played && (
              <div className="bg-zinc-800 rounded-2xl p-4 text-zinc-400">
                Bu maç daha oynanmadı kuzen.
              </div>
            )}

            {selectedMatch.played && (
              <div className="space-y-4">
                <div className="bg-zinc-800 rounded-2xl p-4">
                  <h3 className="font-black mb-3">⚽ Gol Dakikaları</h3>

                  {selectedMatch.events.length === 0 && (
                    <p className="text-zinc-500">Gol yok.</p>
                  )}

                  {selectedMatch.events.map((event, index) => (
                    <div key={index} className="border-b border-zinc-700 py-2">
                      {event.minute}' ⚽ {event.scorer}
                    </div>
                  ))}
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-zinc-800 rounded-2xl p-4">
                    <h3 className="font-black mb-3">📊 Topla Oynama</h3>
                    <p className="text-2xl font-black">
                      %{selectedMatch.stats?.possessionHome} - %{selectedMatch.stats?.possessionAway}
                    </p>
                  </div>

                  <div className="bg-zinc-800 rounded-2xl p-4">
                    <h3 className="font-black mb-3">🎯 Şut</h3>
                    <p className="text-2xl font-black">
                      {selectedMatch.stats?.shotsHome} - {selectedMatch.stats?.shotsAway}
                    </p>
                  </div>

                  <div className="bg-zinc-800 rounded-2xl p-4">
                    <h3 className="font-black mb-3">🥅 İsabetli Şut</h3>
                    <p className="text-2xl font-black">
                      {selectedMatch.stats?.targetHome} - {selectedMatch.stats?.targetAway}
                    </p>
                  </div>

                  <div className="bg-zinc-800 rounded-2xl p-4">
                    <h3 className="font-black mb-3">🟨🟥 Kartlar</h3>
                    <p className="text-lg font-bold">
                      Sarı: {selectedMatch.stats?.yellowHome} - {selectedMatch.stats?.yellowAway}
                    </p>
                    <p className="text-lg font-bold">
                      Kırmızı: {selectedMatch.stats?.redHome} - {selectedMatch.stats?.redAway}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
