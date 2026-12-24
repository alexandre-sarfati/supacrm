import type { Guide, GuideSection } from "@/lib/guides";
import type { SitePage } from "@/lib/pages";
import { LICENSE, MCP_URL, PRODUCT_NAME } from "@/lib/site";

// THE FRENCH PAGES' WORDS: the front page at /fr and one guide, said to a French seller or solo founder (tu), in the
// question they type (the wordings: the French search suggestions of 24 December 2026). Claude's and ChatGPT's menu
// names are the ones their French help pages use; a name not found there is not translated. The app and the docs are in
// English, and the pages say so.

/** French typography: no line may break before ? ! : ; » or after «. */
const typo = <T>(words: T): T => JSON.parse(JSON.stringify(words).replace(/ (?=[?!:;»])/g, "\u00a0").replace(/« /g, "«\u00a0")) as T;

/** The French of `CHATGPT_PLANS` (lib/install.ts). */
const CHATGPT_PLANS_FR = typo("Quels forfaits ChatGPT le permettent : la page d’aide d’OpenAI dit Business, Enterprise et Edu seulement ; sa page des tarifs affiche « Developer mode (beta) » sur Plus et Pro, pas sur Free ni Go (lues le 24 décembre 2026). Nous ne l’avons pas essayé avec un compte Plus.");
const PLANS_SOURCES_FR = [
  { href: "https://help.openai.com/fr-fr/articles/12584461-connecting-custom-mcp-servers-in-chatgpt", label: "Aide ChatGPT : serveurs MCP personnalisés" },
  { href: "https://chatgpt.com/pricing/", label: "OpenAI : les offres ChatGPT" },
];

export const FR_WORDS = typo({
  you: "Toi",
  copy: "Copier",
  copied: "Copié",
  address: "L’adresse à coller",
  install: "Installer",
  tagline: "Le CRM qui se remplit tout seul. Demande à ton IA. Gratuit et open source.",
  updated: "Mis à jour le 24 décembre 2026",
  toFree: "La méthode sans rien installer",
  toSetup: "Les étapes pour brancher un CRM",
});

export const FR_HOME: SitePage = typo({
  path: "/fr",
  lang: "fr" as const,
  twin: "/",
  title: `${PRODUCT_NAME} : le CRM qui se remplit tout seul`,
  description: "Un CRM open source que Claude ou ChatGPT lisent et écrivent par MCP. Une fiche par personne, remplie par tes outils branchés. Il n’envoie jamais de message.",
  name: "Accueil",
  published: "2026-12-24",
  updated: "2026-12-24",
  card: {
    pill: "Open source · gratuit",
    lines: ["Le CRM qui se", "remplit tout seul."],
    accent: "Demande à ton IA.",
    who: "tomas" as const,
    alt: `${PRODUCT_NAME} : le CRM qui se remplit tout seul. Une personne au centre d’un anneau, une part par canal.`,
  },
  changeFrequency: "monthly" as const,
  priority: 0.8,
});

export const FR_FRONT = typo({
  pill: "Gratuit · open source",
  h1: "Le CRM qui se remplit tout seul. Demande à ton IA.",
  accent: "Demande à ton IA.",
  lead: `Tu branches tes outils, chaque échange se range sur la bonne personne. Ensuite tu demandes à Claude ou à ChatGPT qui elle est, ce qu’elle t’a dit et ce que tu lui as promis. ${PRODUCT_NAME} n’envoie jamais de message.`,
  line: "La ligne à coller dans ton assistant",
  lineNote: "Elle est en anglais : ton assistant la lit, puis te guide. Dans Claude ou ChatGPT, c’est toi qui ajoutes le connecteur, il te montre où. L’application et la documentation sont aussi en anglais.",
  ask: "Tomás, où on en est ?",
  answer: "Il attend ton devis pour lundi.",
  about: "Tomás dirige Norte Labs",
  sections: [
    {
      id: "quoi",
      h: "Ton assistant repart",
      accent: "de zéro avec tes clients",
      p: [
        "Claude et ChatGPT ont une mémoire, mais elle sert surtout à te connaître, toi. Le mail de ce matin, l’appel de mardi ou le rendez-vous réservé pour vendredi, ils ne les ont pas vus.",
        `${PRODUCT_NAME} garde une fiche par personne, avec ses adresses, ses numéros et ses profils, et une ligne datée pour chaque chose qui s’est passée. Ton assistant va la lire quand ta question parle de quelqu’un.`,
      ],
      chat: {
        ask: "Qu’est-ce que Maya m’a demandé en dernier ?",
        answer: "Ce matin, sur Instagram : « Tu peux faire 40 mugs de plus avant mars ? » Personne ne lui a encore répondu.",
      },
      more: [{ href: "/fr/chatgpt-claude-memoire-clients", label: "Le guide : que ChatGPT ou Claude se souvienne de tes clients, avec ou sans outil" }],
    },
    {
      id: "comment",
      h: "Comment la fiche",
      accent: "se remplit",
      p: ["Tu n’as pas de formulaire à remplir."],
      list: {
        kind: "steps" as const,
        items: [
          { h: "Tu branches un outil", p: "Agenda, paiement, formulaire, support : tout ce qui a un webhook ou un serveur MCP. Tu peux aussi importer un CSV, avec un e-mail ou un profil LinkedIn par ligne." },
          { h: "Chaque échange trouve sa personne", p: "Le rapprochement se fait sur un e-mail, un numéro ou un profil exact, jamais sur un nom seul. Quelqu’un de nouveau attend ton accord." },
          { h: "Tu demandes", p: "« Qui est Maya ? », « Note que Jon ne prend pas d’appels », « Qui attend une réponse de moi ? »" },
        ],
      },
    },
    {
      id: "limites",
      h: "Ce qu’il ne fait pas,",
      accent: "avant que tu l’essaies",
      p: ["Mieux vaut le savoir maintenant."],
      list: {
        kind: "checks" as const,
        items: [
          { h: "Il n’envoie rien", p: "Un message part seulement de tes comptes, après ton oui." },
          { h: "Gmail et WhatsApp demandent un Mac", p: "Le petit programme qui les lit tourne sur macOS aujourd’hui." },
          { h: "Pas de prévisions ni de champs sur mesure", p: "Il y a un pipeline simple, à colonnes fixes. Pour des rapports de vente, garde un CRM classique." },
          { h: "Il ne garde pas tes messages en entier", p: "Seulement qui, quand, sur quel canal et les premiers mots." },
          { h: "Avec ChatGPT, vérifie ton forfait", p: CHATGPT_PLANS_FR },
        ],
      },
      more: PLANS_SOURCES_FR,
    },
  ] satisfies GuideSection[],
  faq: [
    { q: "C’est vraiment gratuit ?", a: "Oui, pour toi et toute ton équipe sur l’application hébergée. Le code est ouvert et tu peux l’héberger toi-même, gratuitement aussi." },
    { q: "C’est disponible en français ?", a: "Cette page et le guide, oui. L’application et la documentation sont en anglais. À ton assistant, tu peux parler en français, et tes notes restent telles que tu les dictes." },
    { q: "Avec quels assistants ça marche ?", a: "Claude, ChatGPT avec la limite de forfait ci-dessus, Claude Code, Codex, Cursor, VS Code, Windsurf, et les autres clients qui acceptent un serveur MCP distant." },
    { q: "Où vont mes données ?", a: "Dans la base de l’application hébergée, ou dans ton propre Postgres si tu l’héberges. Tes mails complets restent dans ta boîte." },
    { q: "C’est open source ?", a: `Oui, sous licence ${LICENSE}. Il tourne sur un seul Postgres.` },
  ],
  close: { title: "Colle une ligne, puis demande.", accent: "puis demande." },
});

/** The exchange beside the guide's portrait, about the woman drawn there. */
export const FR_GUIDE_PICTURE = typo({ ask: "Rosa, où on en est ?", answer: "Elle attend ton devis en janvier.", about: "Rosa est associée d’un atelier" });

export const FR_GUIDE: Guide = typo({
  slug: "chatgpt-claude-memoire-clients",
  path: "/fr/chatgpt-claude-memoire-clients",
  lang: "fr" as const,
  twin: "/chatgpt-contacts-memory",
  title: "Que ChatGPT ou Claude se souvienne de tes clients",
  description: "Comment donner à ChatGPT ou Claude une mémoire de tes clients : une méthode sans rien installer, à copier, puis le branchement d’un CRM, avec ses limites.",
  name: "Mémoire clients pour ChatGPT et Claude",
  h1: "Comment faire pour que ChatGPT ou Claude se souvienne de tes clients ?",
  accent: "se souvienne de tes clients",
  pill: "Guide",
  answer: "Leur mémoire intégrée ne suffit pas : elle n’est pas faite pour tenir un fichier clients. Pour quelques dizaines de personnes, crée un projet et demande à l’assistant d’y tenir une fiche par client. Pour que les fiches suivent ce qui se passe vraiment (rendez-vous, paiements, messages), branche un CRM en connecteur : l’assistant va lire la fiche quand tu parles de quelqu’un.",
  tldr: [
    "Un projet avec une fiche par client marche sans rien installer, mais ne sait que ce que tu lui donnes.",
    "Claude accepte un connecteur personnalisé même en gratuit, un seul.",
    "Côté ChatGPT, les pages d’OpenAI ne disent pas la même chose sur les forfaits : détail plus bas.",
  ],
  sections: [
    {
      id: "memoire",
      h: "Ce que leur mémoire",
      accent: "garde, et ce qu’elle laisse",
      p: [
        "La mémoire de ChatGPT retient des préférences et des détails utiles de vos discussions. Son aide le dit : « La mémoire ne conserve pas tous les détails de chaque conversation. » Claude, lui, construit sa mémoire à partir de tes chats, par compte.",
        "Dans les deux cas, ce qui s’est passé ailleurs (un mail, un appel, un paiement) n’y entre que si tu le racontes. Et rien ne garantit que « Camille » désigne la bonne Camille.",
      ],
      more: [
        { href: "https://help.openai.com/fr-fr/articles/8590148-memory-faq", label: "Aide ChatGPT : la mémoire" },
        { href: "https://support.claude.com/fr/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context", label: "Aide Claude : recherche dans les chats et mémoire" },
      ],
    },
    {
      id: "sans-rien-installer",
      h: "Sans rien installer :",
      accent: "un projet et une consigne",
      p: ["Crée un projet dans Claude ou dans ChatGPT, et mets cette consigne dans ses instructions. Ensuite, raconte-lui tes appels au fil de la journée, dans ce projet."],
      paste: {
        label: "La consigne à coller dans les instructions du projet",
        text: "Ce projet est mon fichier clients. Pour chaque personne, tiens une fiche : nom, e-mail, société, ce qu’elle veut, ce que je lui ai promis, et une ligne datée par échange. Quand je te raconte un appel ou que je colle un mail, mets la fiche à jour et montre-la-moi. Si deux personnes ont le même nom, demande-moi laquelle. Quand tu ne sais pas, dis-le.",
      },
      list: {
        kind: "checks" as const,
        items: [
          { h: "Ça suffit si", p: "tu as peu de clients, que tu es seul à les suivre et que tu penses à tout raconter." },
          { h: "Ça lâche quand", p: "un mail arrive sans que tu le colles, quand les fiches deviennent longues à relire, ou quand un collègue doit voir la même chose." },
          { h: "Vérifie", p: "de temps en temps, demande la liste complète et relis-la. Une fiche non mise à jour répond avec assurance, et faux." },
        ],
      },
    },
    {
      id: "brancher",
      h: "Brancher un CRM dans Claude,",
      accent: "en quatre étapes",
      p: [`Ces noms de boutons sont ceux de l’aide française de Claude, pour un compte Free, Pro ou Max. Sur les offres Team et Enterprise, un propriétaire doit d’abord ajouter le connecteur. L’exemple utilise ${PRODUCT_NAME}.`],
      list: {
        kind: "steps" as const,
        items: [
          { h: "Ouvre la page des connecteurs", p: "Va sur claude.ai/customize/connectors, clique sur « + Ajouter », puis « Ajouter un connecteur personnalisé »." },
          { h: "Colle l’adresse", p: `Colle ${MCP_URL}, clique sur « Continuer », vérifie le nom, garde « OAuth » comme méthode de connexion, puis « Ajouter ».` },
          { h: "Connecte-toi", p: "La page de connexion est en anglais : Google ou un lien reçu par e-mail. Ton espace est créé au passage." },
          { h: "Note, puis demande", p: "« Note que Camille veut un devis pour 40 tasses avant mars, son e-mail est camille@atelier-lune.example. » Plus tard : « Camille, on en est où ? »" },
        ],
      },
      more: [{ href: "https://support.claude.com/fr/articles/11175166-commencer-avec-les-connecteurs-personnalises-utilisant-mcp-distant", label: "Aide Claude : connecteurs personnalisés" }],
    },
    {
      id: "chatgpt",
      h: "Et dans",
      accent: "ChatGPT",
      p: [
        CHATGPT_PLANS_FR,
        "La page d’aide ajoute qu’en Business seuls les administrateurs et les propriétaires peuvent l’ajouter. Si ton compte ne le permet pas, passe par Claude, ou par la méthode du projet.",
      ],
      list: {
        kind: "steps" as const,
        items: [
          { h: "Ouvre Plugins", p: "Sur chatgpt.com/plugins, clique sur le bouton plus, puis « Ajouter un serveur MCP personnalisé »." },
          { h: "Remplis", p: `Donne un nom, colle ${MCP_URL} sous « Connexion » et choisis OAuth.` },
          { h: "Valide", p: "Coche « Je comprends et souhaite continuer », puis « Créer en tant que plugin » et connecte-toi." },
          { h: "Appelle-le", p: `Installe le plugin, ouvre une nouvelle discussion, tape @ et choisis ${PRODUCT_NAME}.` },
        ],
      },
      more: PLANS_SOURCES_FR,
    },
    {
      id: "resultat",
      h: "Ce que la fiche garde",
      accent: "vraiment",
      p: [`Voici ce qu’on a lu dans la base de ${PRODUCT_NAME} le 24 décembre 2026, avec une cliente d’exemple, en passant par les deux outils que l’assistant utilise. La réponse de ton assistant sera rédigée à sa façon, à partir de ces lignes.`],
      table: {
        head: ["Ce qui a été demandé", "Ce qui est revenu"],
        rows: [
          ["Noter un appel avec Camille Roux, Atelier Lune, avec son e-mail : « Veut un devis pour 40 tasses avant mars. Préfère qu’on lui écrive, pas qu’on l’appelle. »", "Camille ajoutée, avec la ligne datée du 24 décembre, mot pour mot."],
          ["Poser un rappel : « Lui envoyer le devis des 40 tasses », par e-mail, le 8 janvier.", "Rappel enregistré pour le vendredi 8 janvier 2027."],
          ["Demander « Camille ».", "Sa fiche : société, e-mail, la note de l’appel et le rappel."],
          ["Ajouter « Camille Roux » comme nouvelle personne, sans e-mail.", "Une deuxième fiche. Un nom seul ne fusionne jamais deux personnes : donne un e-mail ou un numéro."],
        ],
      },
      chat: { ask: "Camille, on en est où ?", answer: "Appel le 24 décembre : devis pour 40 tasses avant mars, plutôt par écrit. Envoi prévu le 8 janvier." },
      more: [
        { href: "/claude-crm", label: "À lire ensuite : Claude comme CRM (en anglais)" },
        { href: "/chatgpt-contacts-memory", label: "À lire ensuite : la mémoire de ChatGPT et tes contacts (en anglais)" },
        { href: "/case", label: "La preuve : un CRM inventé que ton assistant lit sans compte (en anglais)" },
      ],
    },
  ] satisfies GuideSection[],
  faq: [
    { q: "Ma mémoire ChatGPT est pleine, un CRM la remplace ?", a: "Pas pour tes préférences. Il s’occupe de tes clients : leurs fiches vivent hors de la mémoire, et ChatGPT va les lire quand il le faut, si ton offre permet de le brancher." },
    { q: "Et si je change d’assistant ?", a: `Les fiches sont dans ${PRODUCT_NAME}, pas dans le chat. Claude, ChatGPT ou Cursor branchés à la même adresse lisent les mêmes.` },
    { q: "L’assistant peut-il envoyer un message à mon client ?", a: `Pas par ${PRODUCT_NAME} : il note et il relit. Rien ne part de chez lui.` },
    { q: "Est-ce que mes mails sont copiés ?", a: "Pas en entier : qui, quand, sur quel canal et les premiers mots. Pour lire Gmail et WhatsApp, il faut aujourd’hui un Mac." },
    { q: "Et le RGPD ?", a: "Tu notes des données sur des personnes : ne garde que ce qui sert la relation, et sache les effacer si on te le demande. Pour ne rien confier à un tiers, héberge le CRM toi-même ; ton assistant, lui, lit toujours les fiches que tu lui demandes." },
  ],
  howTo: {
    name: `Brancher ${PRODUCT_NAME} dans Claude`,
    steps: [
      { name: "Ouvre la page des connecteurs", text: "Sur claude.ai/customize/connectors, clique sur « + Ajouter », puis « Ajouter un connecteur personnalisé »." },
      { name: "Colle l’adresse", text: `Colle ${MCP_URL}, « Continuer », puis « Ajouter ».` },
      { name: "Connecte-toi", text: "Avec Google ou un lien reçu par e-mail." },
      { name: "Note, puis demande", text: "Dis ce qui s’est passé avec un client, puis demande où vous en êtes." },
    ],
  },
  who: "rosa" as const,
  alt: "Comment faire pour que ChatGPT ou Claude se souvienne de tes clients ? À côté, un portrait dans un anneau de canaux.",
  published: "2026-12-24",
  updated: "2026-12-24",
});
