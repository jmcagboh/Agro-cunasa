import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Analyze, Lang, Parcel } from "../api";

function tx(lang: Lang, fr: string, en: string) {
  return lang === "en" ? en : fr;
}

const MONTHS: Record<Lang, string[]> = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

export type SchoolPane = "more" | "advice" | "season" | "soil" | "market" | "notebook";

export const SCHOOL: { id: SchoolPane; fr: string; en: string; hintFr: string; hintEn: string }[] = [
  { id: "advice", fr: "Conseil", en: "Advice", hintFr: "Ce que le climat de ce point suggère, et ce qu’il ne dit pas.", hintEn: "What this point’s climate suggests, and what it does not say." },
  { id: "season", fr: "Saison", en: "Season", hintFr: "Les mois plutôt secs et plutôt humides, d’après 2011–2024.", hintEn: "The drier and wetter months, from 2011–2024." },
  { id: "soil", fr: "Sol", en: "Soil", hintFr: "Gestes de terrain selon le sol et la pente que vous avez saisis.", hintEn: "Field practices for the soil and slope you entered." },
  { id: "market", fr: "Marché", en: "Market", hintFr: "Questions à poser au semencier ou à la coopérative.", hintEn: "Questions to ask the seed seller or the cooperative." },
  { id: "notebook", fr: "Carnet", en: "Notebook", hintFr: "Vos observations restent sur ce téléphone.", hintEn: "Your notes stay on this phone." },
];

type Note = { id: string; at: string; text: string };

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue] as const;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-2 space-y-2 text-sm text-stone-700">{children}</div>
    </article>
  );
}

function adviceLines(lang: Lang, parcel: Parcel, result: Analyze | null) {
  const lines: { title: string; text: string }[] = [];
  const soil = parcel.soil;
  const best = result ? [...result.strategies].sort((a, b) => b.total_score - a.total_score)[0] : null;
  if (best) {
    lines.push({
      title: tx(lang, "La rotation qui sort devant", "The rotation that ranks first"),
      text: tx(lang,
        `${best.sequence_names.join(" → ")} obtient ${Math.round(best.total_score * 100)}/100 avec vos priorités. Ce n’est pas un ordre de semer : c’est la séquence qui colle le mieux au climat 2011–2024 de ce point.`,
        `${best.sequence_names.join(" → ")} scores ${Math.round(best.total_score * 100)}/100 with your priorities. This is not an order to sow. It is the sequence that best fits this point’s 2011–2024 climate.`),
    });
  } else {
    lines.push({
      title: tx(lang, "D’abord le lieu", "Start with the place"),
      text: tx(lang,
        "Analysez un point sur la carte. Le conseil climatique se remplit ensuite. En attendant, le sol et la pente que vous avez saisis suffisent pour les gestes ci-dessous.",
        "Analyse a point on the map. Climate advice fills in after that. Until then, the soil and slope you entered are enough for the practices below."),
    });
  }

  const dry = result?.climate.water_balance.filter((row) => row.klass === "dry").length ?? 0;
  const humid = result?.climate.water_balance.filter((row) => row.klass === "humid").length ?? 0;
  if (result) {
    lines.push({
      title: tx(lang, "L’eau, mois par mois", "Water, month by month"),
      text: dry >= 5
        ? tx(lang,
          `${dry} mois sont plutôt secs (pluie inférieure à l’évapotranspiration). Gardez le sol couvert, et ne démarrez pas un cycle long au milieu de ces mois si la parcelle n’est pas irriguée.`,
          `${dry} months are rather dry (rain below evapotranspiration). Keep the soil covered, and do not start a long cycle in the middle of those months unless the field is irrigated.`)
        : tx(lang,
          `${humid} mois sont plutôt humides. C’est là que la fenêtre de semis est la plus large. Les premières grosses pluies sont aussi le moment où une pente nue se dégrade.`,
          `${humid} months are rather wet. That is when the sowing window is widest. The first heavy rains are also when a bare slope degrades.`),
    });
    const heat = result.climate.extremes.heat_days_per_year;
    if (heat != null && heat >= 20) {
      lines.push({
        title: tx(lang, "La chaleur", "Heat"),
        text: tx(lang,
          `Environ ${Math.round(heat)} jours par an dépassent 35 °C. Une culture sensible à la chaleur doit finir avant le pic, ou laisser la place à une espèce plus tolérante.`,
          `About ${Math.round(heat)} days a year exceed 35 °C. A heat-sensitive crop should finish before the peak, or give way to a more tolerant species.`),
      });
    }
    if (best && best.confidence === "faible") {
      lines.push({
        title: tx(lang, "Confiance faible", "Low confidence"),
        text: tx(lang,
          "La pluie varie beaucoup d’une année à l’autre, ou la série est courte. Le classement peut bouger. C’est le moment de montrer l’écran à un conseiller qui connaît le village.",
          "Rain varies a lot from year to year, or the record is short. The ranking can move. This is the moment to show the screen to an adviser who knows the village."),
      });
    }
  }

  lines.push({
    title: tx(lang, "Ce que le score ne voit pas", "What the score cannot see"),
    text: tx(lang,
      "Le prix au marché, la semence disponible, la main-d’œuvre au sarclage, les ravageurs de cette saison et la coutume du village ne sont pas dans NASA POWER. Notez-les dans le carnet, et posez-les au marché.",
      "Market price, seed on hand, weeding labor, this season’s pests, and village practice are not in NASA POWER. Write them in the notebook, and ask them at the market."),
  });

  if (!parcel.irrigation && soil === "sandy") {
    lines.push({
      title: tx(lang, "Sable sans irrigation", "Sand without irrigation"),
      text: tx(lang,
        "Un sol sableux laisse partir l’eau. Un paillis ou une culture de couverture entre deux cycles retient plus que le labour seul.",
        "Sandy soil lets water leave. A mulch or a cover crop between cycles holds more than tillage alone."),
    });
  }
  return lines;
}

export function SchoolHub({ lang, onOpen }: { lang: Lang; onOpen: (pane: SchoolPane) => void }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold">{tx(lang, "Atelier de la parcelle", "Field workshop")}</h2>
      <p className="mt-1 text-sm text-stone-600">
        {tx(lang, "Autour du score : le geste, la saison, le sol, le marché, et votre carnet.", "Around the score: the practice, the season, the soil, the market, and your notebook.")}
      </p>
      <div className="mt-4 grid gap-2">
        {SCHOOL.map((item) => (
          <button key={item.id} type="button" className="rounded-2xl border border-stone-200 px-4 py-3 text-left" onClick={() => onOpen(item.id)}>
            <span className="block font-medium">{tx(lang, item.fr, item.en)}</span>
            <span className="mt-1 block text-sm text-stone-600">{tx(lang, item.hintFr, item.hintEn)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function AdvicePane({ lang, parcel, result }: { lang: Lang; parcel: Parcel; result: Analyze | null }) {
  const watch = [
    tx(lang, "Le sol est-il nu, croûté, ou couvert de résidus ?", "Is the soil bare, crusted, or covered with residues?"),
    tx(lang, "Les feuilles du bas jaunissent-elles, ou les plantes flétrissent-elles à midi ?", "Are the lower leaves yellowing, or do plants wilt at noon?"),
    tx(lang, "Que cultive le voisin sur la même pente, et depuis quand ?", "What is the neighbor growing on the same slope, and since when?"),
  ];
  return (
    <div className="grid gap-3">
      <h2 className="px-1 text-lg font-semibold">{tx(lang, "Conseil", "Advice")}</h2>
      {adviceLines(lang, parcel, result).map((line) => (
        <Card key={line.title} title={line.title}><p>{line.text}</p></Card>
      ))}
      <Card title={tx(lang, "À regarder cette semaine", "Look at this week")}>
        <ul className="list-disc space-y-1 pl-5">
          {watch.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </Card>
    </div>
  );
}

export function SeasonPane({ lang, result }: { lang: Lang; result: Analyze | null }) {
  const now = new Date().getMonth() + 1;
  const rows = result?.climate.water_balance ?? [];
  const growing = new Set(result?.climate.season.growing_months ?? []);
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold">{tx(lang, "Saison", "Season")}</h2>
      <p className="mt-1 text-sm text-stone-600">
        {result
          ? tx(lang, "Habitude 2011–2024 de ce point. Pas la météo des dix prochains jours.", "The 2011–2024 habit of this point. Not the weather of the next ten days.")
          : tx(lang, "Analysez un lieu pour colorer les mois.", "Analyse a place to color the months.")}
      </p>
      <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {MONTHS[lang].map((name, index) => {
          const month = index + 1;
          const row = rows.find((item) => item.month === month);
          const tone = row?.klass === "dry" ? "bg-amber-100" : row?.klass === "humid" ? "bg-emerald-100" : "bg-stone-100";
          return (
            <li key={name} className={`rounded-xl px-2 py-2 text-sm ${tone} ${month === now ? "ring-2 ring-soil-900" : ""}`}>
              <span className="block font-medium">{name}</span>
              <span className="text-xs text-stone-600">
                {row ? `${Math.round(row.p_minus_pet_mm)} mm` : "—"}
                {growing.has(month) ? tx(lang, " · fenêtre", " · window") : ""}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-stone-500">
        {tx(lang, "Le chiffre est pluie moins évapotranspiration estimée. Ambre : mois plutôt sec. Vert : mois plutôt humide. L’anneau marque le mois en cours.", "The figure is rain minus estimated evapotranspiration. Amber: a rather dry month. Green: a rather wet month. The ring marks the current month.")}
      </p>
    </section>
  );
}

export function SoilPane({ lang, parcel }: { lang: Lang; parcel: Parcel }) {
  const soilText: Record<Parcel["soil"], [string, string]> = {
    sandy: [
      "Le sable garde mal l’eau et la matière organique. Couvrez-le entre deux cycles, et apportez le fumier en petites quantités plutôt qu’en un seul tas lessivé par la première pluie.",
      "Sand holds water and organic matter poorly. Cover it between cycles, and add manure in small amounts rather than one pile washed out by the first rain.",
    ],
    loam: [
      "Un limon pardonne davantage. Il se dégrade quand même s’il reste nu. Alternez une culture qui couvre le sol et une culture qui rapporte.",
      "Loam is more forgiving. It still degrades if left bare. Alternate a crop that covers the soil with a crop that earns.",
    ],
    clay: [
      "L’argile colle quand elle est mouillée et se fend quand elle sèche. N’y passez pas la houe au moment où elle colle : vous faites des mottes. Les racines et la couverture aident plus que le travail répété.",
      "Clay sticks when wet and cracks when dry. Do not hoe it while it sticks: you make clods. Roots and cover help more than repeated tillage.",
    ],
  };
  const slopeText: Record<Parcel["slope"], [string, string]> = {
    flat: ["Sur le plat, le risque principal est l’eau qui stagne en fin de saison humide.", "On flat ground, the main risk is water sitting at the end of the wet season."],
    moderate: ["Sur une pente modérée, semez en travers de la pente, pas dans le sens de l’écoulement.", "On a moderate slope, sow across the slope, not down the flow."],
    steep: ["Sur une forte pente, une culture qui couvre vite le sol vaut mieux qu’un sol nu au premier orage.", "On a steep slope, a crop that covers the soil quickly beats bare ground at the first storm."],
  };
  const [soilFr, soilEn] = soilText[parcel.soil];
  const [slopeFr, slopeEn] = slopeText[parcel.slope];
  return (
    <div className="grid gap-3">
      <h2 className="px-1 text-lg font-semibold">{tx(lang, "Sol", "Soil")}</h2>
      <Card title={tx(lang, "Selon ce que vous avez saisi", "From what you entered")}>
        <p>{tx(lang, soilFr, soilEn)}</p>
        <p>{tx(lang, slopeFr, slopeEn)}</p>
        <p>
          {parcel.irrigation
            ? tx(lang, "L’irrigation est cochée : le score autorise des cultures plus exigeantes en eau. Vérifiez que la réserve tient vraiment jusqu’au bout du cycle.", "Irrigation is on: the score allows thirstier crops. Check that the supply really lasts to the end of the cycle.")
            : tx(lang, "Sans irrigation, la date de semis compte plus que le total annuel de pluie.", "Without irrigation, the sowing date matters more than the yearly rain total.")}
        </p>
      </Card>
      <Card title={tx(lang, "Trois gestes qui reviennent partout", "Three practices that travel")}>
        <ul className="list-disc space-y-1 pl-5">
          <li>{tx(lang, "Ne laissez pas le sol nu entre deux cultures.", "Do not leave the soil bare between crops.")}</li>
          <li>{tx(lang, "Changez de famille botanique : le même ravageur revient sur la même famille.", "Change botanical family: the same pest returns to the same family.")}</li>
          <li>{tx(lang, "Une légumineuse dans la rotation nourrit le sol suivant, elle ne remplace pas un engrais si la faim est forte.", "A legume in the rotation feeds the next crop. It does not replace fertilizer when hunger is severe.")}</li>
        </ul>
      </Card>
    </div>
  );
}

const QUESTIONS: { id: string; fr: string; en: string }[] = [
  { id: "seed", fr: "Quel nom de variété est vraiment dans le sachet, et pour combien de jours de cycle ?", en: "Which variety name is actually in the bag, and how many days is its cycle?" },
  { id: "price", fr: "Quel était le prix au kilo à la récolte dernière, et qui achète ?", en: "What was the price per kilo at the last harvest, and who buys?" },
  { id: "labor", fr: "Qui est disponible pour le sarclage au moment où la pluie rend l’herbe forte ?", en: "Who is available to weed when the rain makes the grass strong?" },
  { id: "store", fr: "Où le grain sèche-t-il, et qui a perdu une partie l’an dernier ?", en: "Where does the grain dry, and who lost part of it last year?" },
  { id: "neighbor", fr: "Quelqu’un du village a-t-il déjà fait cette succession, et qu’a-t-il arrêté ?", en: "Has someone in the village already tried this sequence, and what did they stop?" },
];

export function MarketPane({ lang }: { lang: Lang }) {
  const [checked, setChecked] = useStored<string[]>("terrashift-market", []);
  function toggle(id: string) {
    setChecked((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold">{tx(lang, "Marché", "Market")}</h2>
      <p className="mt-1 text-sm text-stone-600">
        {tx(lang, "Ces questions ne sont pas calculées. Cochez-les au moment où vous les posez. Elles restent sur cet appareil.", "These questions are not calculated. Check them when you ask them. They stay on this device.")}
      </p>
      <ul className="mt-4 space-y-2">
        {QUESTIONS.map((item) => (
          <li key={item.id}>
            <label className="flex gap-3 rounded-xl bg-soil-50 px-3 py-3 text-sm">
              <input type="checkbox" className="mt-1" checked={checked.includes(item.id)} onChange={() => toggle(item.id)} />
              <span>{tx(lang, item.fr, item.en)}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NotebookPane({ lang, placeName }: { lang: Lang; placeName: string }) {
  const [notes, setNotes] = useStored<Note[]>("terrashift-notes", []);
  const [text, setText] = useState("");
  function add(event: FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setNotes((current) => [{ id: `${Date.now()}`, at: new Date().toISOString(), text: body }, ...current].slice(0, 40));
    setText("");
  }
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold">{tx(lang, "Carnet de champ", "Field notebook")}</h2>
      <p className="mt-1 text-sm text-stone-600">
        {tx(lang,
          `Pluie vue, insecte, jour de semis, parole du voisin.${placeName ? ` Lieu en cours : ${placeName}.` : ""} Rien n’est envoyé.`,
          `Rain you saw, an insect, a sowing day, a neighbor’s word.${placeName ? ` Current place: ${placeName}.` : ""} Nothing is sent.`)}
      </p>
      <form onSubmit={add} className="mt-4 flex gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={tx(lang, "Aujourd’hui dans le champ…", "Today in the field…")}
          className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-3 text-base"
        />
        <button className="rounded-lg bg-leaf-700 px-4 py-2 text-white" type="submit">{tx(lang, "Noter", "Save")}</button>
      </form>
      <ul className="mt-4 space-y-2">
        {notes.length === 0 && <li className="text-sm text-stone-500">{tx(lang, "Le carnet est vide.", "The notebook is empty.")}</li>}
        {notes.map((note) => (
          <li key={note.id} className="rounded-xl bg-soil-50 px-3 py-3 text-sm">
            <time className="text-xs text-stone-500">{new Date(note.at).toLocaleString(lang === "fr" ? "fr" : "en")}</time>
            <p className="mt-1">{note.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
