export type Locale = "en" | "fr";

export const messages = {
  en: {
    "nav.projects": "Projects",
    "nav.submit": "Submit",
    "nav.vote": "Peer vote",
    "nav.judge": "Judge",
    "nav.leaderboard": "Leaderboard",
    "nav.join": "Join code",
    "nav.admin": "Admin",
    "nav.gallery": "Gallery",
    "nav.signIn": "Sign in",
    "nav.switchUser": "Sign out",

    "home.eyebrow": "Adapted from Hack Club Podium",
    "home.cta": "Create account / sign in",
    "home.continue": "Continue",
    "home.open": "Open app",
    "home.leaderboard": "View leaderboard",
    "home.gallery": "Public gallery",
    "home.blurb":
      "Presenters ship write-ups here. A separate voting track casts top-3 peer votes. Designated judges score with your rubric.",
    "home.phase": "phase",
    "home.joinHint": "join with your track code on /join",
    "home.noEvent": "Organizers create the event from the admin console.",

    "login.title": "Sign in to BrébeufHx Judging",
    "login.blurb":
      "Create an account, then enter the code your organizer gave you — presenter, voter, judge, or organizer.",
    "login.create": "Create account",
    "login.signin": "Sign in",
    "login.name": "Name",
    "login.email": "Email",
    "login.password": "Password *",
    "login.passwordHint": "At least 6 characters",
    "login.submitCreate": "Create account",
    "login.submitSignin": "Sign in",
    "login.after": "After signup, open /join with your track code (unless you are the organizer account).",
    "login.haveCode": "I have a join code",
    "login.working": "Working…",

    "join.title": "Join an event track",
    "join.signedInAs": "Signed in as",
    "join.blurb": "Enter the organizer code for your track:",
    "join.presenter": "Presenter code — you build & submit a project (no peer voting)",
    "join.voter": "Voter code — independent track; vote for the Public's Choice prize",
    "join.judge": "Judge code — designated rubric scoring",
    "join.organizer": "Organizer code — co-admins (private)",
    "join.code": "Event track code",
    "join.placeholder": "Ask your organizer",
    "join.submit": "Join track",
    "join.joining": "Joining…",

    "dashboard.voterTitle": "Presenting projects to vote on",
    "dashboard.title": "Projects",
    "dashboard.voterBlurb":
      "You are on the separate voting track. Browse write-ups, then cast your top-3 on Peer vote.",
    "dashboard.participantBlurb":
      "You are on the presenting track. Submit or join a team — you do not cast peer votes.",
    "dashboard.staffBlurb": "Browse presenting-track submissions, checks, and flags.",
    "dashboard.submit": "Submit a project",
    "dashboard.editMine": "Edit my submission",
    "dashboard.castVotes": "Cast peer votes",
    "dashboard.joinTeamTitle": "Join a teammate's project",
    "dashboard.joinTeamBlurb":
      "If someone already created the team write-up, enter their team join code.",
    "dashboard.youAre": "you are",
    "dashboard.noEvent": "No event",

    "vote.title": "Voting track — top {limit}",
    "vote.blurb":
      "You are on the independent voting track for the Public's Choice prize. Presenters cannot vote. Pick your top {limit} presenting projects — each is worth {points} point.",
    "vote.submit": "Submit top {limit}",
    "vote.saving": "Saving…",
    "vote.selected": "Selected {count}/{limit}",
    "vote.ballotOnFile": "Ballot on file",
    "vote.topPick": "Top pick",
    "vote.openWriteup": "Open write-up",
    "vote.clear": "Clear",
    "vote.loading": "Loading projects…",
    "vote.saved":
      "Ballot saved. Each of your {limit} picks counts for {points} point.",
    "vote.wrongTrack":
      "Peer voting is only for the separate voting track — not presenters. Join with the voter code.",
    "vote.loadFailed": "Failed to load voting data.",

    "judge.title": "Judge scoring",
    "judge.blurb":
      "Score only the projects assigned to you using the organizer rubric. Independent voter ballots are counted separately for the Public's Choice prize.",
    "judge.progress": "Judging progress",
    "judge.done": "scored",
    "judge.remaining": "remaining",
    "judge.next": "Next unscored",
    "judge.needsScore": "Needs score",
    "judge.scored": "Scored",
    "judge.notes": "Judge notes",
    "judge.notesPlaceholder": "Strengths, concerns, demo notes…",
    "judge.save": "Save rubric score",
    "judge.saving": "Saving…",
    "judge.loading": "Loading assignments…",
    "judge.empty": "No projects assigned yet. Ask an organizer to assign teams to you.",
    "judge.vetoed": "This project was vetoed and cannot be scored.",
    "judge.fullWriteup": "Full write-up",

    "leaderboard.title": "Leaderboard",
    "leaderboard.hiddenTitle": "Leaderboard hidden",
    "leaderboard.hiddenBlurb":
      "Peer voters can't view rankings while voting is underway — that keeps ballots independent. Cast your top-3 on the vote page instead.",
    "leaderboard.hiddenBlurbParticipant":
      "Presenting teams can't view the leaderboard — rankings stay with organizers and judges. Head back to your project instead.",
    "leaderboard.goVote": "Go to peer vote",
    "leaderboard.goProjects": "Back to projects",
    "leaderboard.export": "Export CSV",
    "leaderboard.project": "Project",
    "leaderboard.peer": "Peer pts",
    "leaderboard.judge": "Judge avg",
    "leaderboard.judges": "Judges",
    "leaderboard.total": "Total",
    "leaderboard.flags": "Flags",
    "leaderboard.noEvent": "No event yet.",
    "leaderboard.blurb":
      "Judge rubric scores and Public's Choice (independent voters) are ranked separately for their own prizes. Presenters and voters cannot view this page.",
    "leaderboard.judgesTitle": "Judges' leaderboard",
    "leaderboard.judgesBlurb":
      "Ranked exclusively by designated judge rubric scores.",
    "leaderboard.publicChoiceTitle": "Public's Choice",
    "leaderboard.publicChoiceBlurb":
      "Separate prize determined exclusively by independent voters.",
    "leaderboard.votes": "Votes",

    "gallery.title": "Project gallery",
    "gallery.subtitle":
      "Browse every BrébeufHx submission. Scan a booth QR to jump straight to a team.",
    "gallery.empty": "No projects yet — check back once submissions open.",
    "gallery.booth": "Booth",
    "booth.label": "Your assigned booth",
    "booth.banner": "Booth {booth}",
    "booth.viewProject": "View project",

    "submit.title": "Submit your project",
    "submit.blurb":
      "Presenting track only. Fill your project write-up here. Peer voting is done by a different track.",
    "submit.joinExisting": "Or join an existing team",
    "submit.phaseClosed": "Event phase is",
    "submit.phaseClosed2": "Submissions may be closed.",

    "project.backProjects": "Back to projects",
    "project.backGallery": "Back to gallery",
    "project.notFound": "Project not found",
    "project.notFoundBlurb": "That submission isn't in this event, or the link is wrong.",
    "project.edit": "Edit submission",
    "project.shipChecks": "Ship checks",
    "project.team": "Team",
    "project.about": "About",
    "project.inspiration": "Inspiration",
    "project.howBuilt": "How we built it",
    "project.challenges": "Challenges",
    "project.accomplishments": "Accomplishments",
    "project.whatsNext": "What's next",

    "viewAs.organizer": "Organizer view",
    "viewAs.viewing": "Viewing as {role} (organizer preview)",
    "viewAs.admin": "Admin",
    "viewAs.presenter": "Presenter",
    "viewAs.voter": "Voter",
    "viewAs.judge": "Judge",

    "common.loading": "Loading…",
    "common.error": "Something went wrong.",
    "common.as": "as",
  },
  fr: {
    "nav.projects": "Projets",
    "nav.submit": "Soumettre",
    "nav.vote": "Votes pairs",
    "nav.judge": "Juger",
    "nav.leaderboard": "Classement",
    "nav.join": "Code d'accès",
    "nav.admin": "Admin",
    "nav.gallery": "Galerie",
    "nav.signIn": "Connexion",
    "nav.switchUser": "Déconnexion",

    "home.eyebrow": "Adapté de Hack Club Podium",
    "home.cta": "Créer un compte / se connecter",
    "home.continue": "Continuer",
    "home.open": "Ouvrir l'app",
    "home.leaderboard": "Voir le classement",
    "home.gallery": "Galerie publique",
    "home.blurb":
      "Les présentateurs publient ici. Une piste de vote séparée attribue 3 votes. Les juges notent avec votre grille.",
    "home.phase": "phase",
    "home.joinHint": "rejoignez avec votre code sur /join",
    "home.noEvent": "Les organisateurs créent l'événement depuis la console admin.",

    "login.title": "Connexion à BrébeufHx Judging",
    "login.blurb":
      "Créez un compte, puis entrez le code fourni par l'organisateur — présentateur, voteur, juge ou organisateur.",
    "login.create": "Créer un compte",
    "login.signin": "Connexion",
    "login.name": "Nom",
    "login.email": "Courriel",
    "login.password": "Mot de passe *",
    "login.passwordHint": "Au moins 6 caractères",
    "login.submitCreate": "Créer un compte",
    "login.submitSignin": "Se connecter",
    "login.after":
      "Après l'inscription, ouvrez /join avec votre code de piste (sauf si vous êtes organisateur).",
    "login.haveCode": "J'ai un code d'accès",
    "login.working": "En cours…",

    "join.title": "Rejoindre une piste",
    "join.signedInAs": "Connecté en tant que",
    "join.blurb": "Entrez le code de l'organisateur pour votre piste :",
    "join.presenter": "Code présentateur — vous créez et soumettez un projet (pas de vote)",
    "join.voter": "Code voteur — piste indépendante; vote pour le prix Choix du public",
    "join.judge": "Code juge — notation avec la grille",
    "join.organizer": "Code organisateur — co-admins (privé)",
    "join.code": "Code de piste",
    "join.placeholder": "Demandez à l'organisateur",
    "join.submit": "Rejoindre",
    "join.joining": "Connexion…",

    "dashboard.voterTitle": "Projets à évaluer",
    "dashboard.title": "Projets",
    "dashboard.voterBlurb":
      "Vous êtes sur la piste de vote séparée. Parcourez les projets, puis votez pour votre top-3.",
    "dashboard.participantBlurb":
      "Vous êtes sur la piste présentateur. Soumettez ou rejoignez une équipe — vous ne votez pas.",
    "dashboard.staffBlurb": "Parcourez les soumissions, vérifications et signalements.",
    "dashboard.submit": "Soumettre un projet",
    "dashboard.editMine": "Modifier ma soumission",
    "dashboard.castVotes": "Voter",
    "dashboard.joinTeamTitle": "Rejoindre l'équipe d'un coéquipier",
    "dashboard.joinTeamBlurb":
      "Si quelqu'un a déjà créé la fiche d'équipe, entrez le code d'équipe.",
    "dashboard.youAre": "vous êtes",
    "dashboard.noEvent": "Aucun événement",

    "vote.title": "Piste de vote — top {limit}",
    "vote.blurb":
      "Vous êtes sur la piste de vote indépendante pour le prix Choix du public. Les présentateurs ne votent pas. Choisissez votre top {limit} — chaque choix vaut {points} point.",
    "vote.submit": "Soumettre le top {limit}",
    "vote.saving": "Enregistrement…",
    "vote.selected": "Sélectionnés {count}/{limit}",
    "vote.ballotOnFile": "Bulletin enregistré",
    "vote.topPick": "Choix",
    "vote.openWriteup": "Ouvrir la fiche",
    "vote.clear": "Effacer",
    "vote.loading": "Chargement des projets…",
    "vote.saved":
      "Bulletin enregistré. Chacun de vos {limit} choix compte pour {points} point.",
    "vote.wrongTrack":
      "Le vote pair est réservé à la piste voteurs — pas aux présentateurs. Utilisez le code voteur.",
    "vote.loadFailed": "Échec du chargement des votes.",

    "judge.title": "Notation des juges",
    "judge.blurb":
      "Notez uniquement les projets qui vous sont assignés avec la grille. Les votes indépendants comptent séparément pour le prix Choix du public.",
    "judge.progress": "Progression",
    "judge.done": "notés",
    "judge.remaining": "restants",
    "judge.next": "Prochain non noté",
    "judge.needsScore": "À noter",
    "judge.scored": "Noté",
    "judge.notes": "Notes du juge",
    "judge.notesPlaceholder": "Forces, préoccupations, notes de démo…",
    "judge.save": "Enregistrer la note",
    "judge.saving": "Enregistrement…",
    "judge.loading": "Chargement des assignations…",
    "judge.empty": "Aucun projet assigné. Demandez à un organisateur de vous en assigner.",
    "judge.vetoed": "Ce projet a été vetoé et ne peut pas être noté.",
    "judge.fullWriteup": "Fiche complète",

    "leaderboard.title": "Classement",
    "leaderboard.hiddenTitle": "Classement masqué",
    "leaderboard.hiddenBlurb":
      "Les voteurs ne voient pas le classement pendant le vote — pour garder les bulletins indépendants. Votez sur la page Votes pairs.",
    "leaderboard.hiddenBlurbParticipant":
      "Les équipes présentatrices ne voient pas le classement — il reste réservé aux organisateurs et juges. Retournez à votre projet.",
    "leaderboard.goVote": "Aller voter",
    "leaderboard.goProjects": "Retour aux projets",
    "leaderboard.export": "Exporter CSV",
    "leaderboard.project": "Projet",
    "leaderboard.peer": "Pts pairs",
    "leaderboard.judge": "Moy. juges",
    "leaderboard.judges": "Juges",
    "leaderboard.total": "Total",
    "leaderboard.flags": "Signalements",
    "leaderboard.noEvent": "Aucun événement pour l'instant.",
    "leaderboard.blurb":
      "Les notes des juges et le Choix du public (voteurs indépendants) sont classés séparément pour leurs prix respectifs. Les présentateurs et voteurs ne voient pas cette page.",
    "leaderboard.judgesTitle": "Classement des juges",
    "leaderboard.judgesBlurb":
      "Classé uniquement selon les notes de la grille des juges.",
    "leaderboard.publicChoiceTitle": "Choix du public",
    "leaderboard.publicChoiceBlurb":
      "Prix distinct déterminé exclusivement par les voteurs indépendants.",
    "leaderboard.votes": "Votes",

    "gallery.title": "Galerie des projets",
    "gallery.subtitle":
      "Parcourez les soumissions BrébeufHx. Scannez le QR du kiosque pour ouvrir une équipe.",
    "gallery.empty": "Aucun projet pour l'instant — revenez quand les soumissions ouvrent.",
    "gallery.booth": "Kiosque",
    "booth.label": "Votre kiosque assigné",
    "booth.banner": "Kiosque {booth}",
    "booth.viewProject": "Voir le projet",

    "submit.title": "Soumettre votre projet",
    "submit.blurb":
      "Piste présentateur seulement. Remplissez la fiche ici. Le vote pair est fait par une autre piste.",
    "submit.joinExisting": "Ou rejoindre une équipe existante",
    "submit.phaseClosed": "La phase de l'événement est",
    "submit.phaseClosed2": "Les soumissions peuvent être fermées.",

    "project.backProjects": "Retour aux projets",
    "project.backGallery": "Retour à la galerie",
    "project.notFound": "Projet introuvable",
    "project.notFoundBlurb": "Cette soumission n'est pas dans cet événement, ou le lien est incorrect.",
    "project.edit": "Modifier la soumission",
    "project.shipChecks": "Vérifications",
    "project.team": "Équipe",
    "project.about": "À propos",
    "project.inspiration": "Inspiration",
    "project.howBuilt": "Comment on l'a construit",
    "project.challenges": "Défis",
    "project.accomplishments": "Réussites",
    "project.whatsNext": "Prochaines étapes",

    "viewAs.organizer": "Vue organisateur",
    "viewAs.viewing": "Vue {role} (aperçu organisateur)",
    "viewAs.admin": "Admin",
    "viewAs.presenter": "Présentateur",
    "viewAs.voter": "Voteur",
    "viewAs.judge": "Juge",

    "common.loading": "Chargement…",
    "common.error": "Une erreur est survenue.",
    "common.as": "en tant que",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];

export function translate(
  locale: Locale,
  key: MessageKey,
  vars?: Record<string, string>,
): string {
  let text: string = messages[locale][key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(`{${k}}`, v);
    }
  }
  return text;
}
