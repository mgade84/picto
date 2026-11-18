// UI strings. "{name}" placeholders are filled in by t(key, params).
// Values may also be functions of params (used for plurals).

export const LANGUAGES = ["da", "en"];
export const DEFAULT_LANGUAGE = "da";

// ARASAAC locales to search, in order, until one returns results.
// ARASAAC accepts "da" but has no Danish keywords, so Danish searches
// Norwegian Bokmål (close to Danish for many words), then English.
export const SEARCH_LOCALES = {
    da: ["nb", "en"],
    en: ["en"],
};

const da = {
    "language.name": "Dansk",
    "language.nb": "norsk",
    "language.en": "engelsk",

    "menu.open": "Åbn menu",
    "menu.collections": "Mine Picto-samlinger",
    "menu.settings": "Indstillinger",
    "menu.about": "Om",

    "lock.label": "Lås redigering",
    "lock.tooltipLocked": "Redigering er låst. Tryk for at låse op.",
    "lock.tooltipUnlocked": "Tryk for at låse redigering.",

    "list.sequences": "Sekvenser",
    "list.empty": "Ingen sekvenser endnu. Opret en for at begynde at tilføje piktogrammer.",
    "list.emptyLocked": "Ingen sekvenser endnu. Lås op for at oprette en.",
    "list.new": "Ny sekvens",
    "list.rename": "Omdøb {name}",
    "list.delete": "Slet {name}",
    "list.print": "Udskriv {name}",
    count: ({ n }) => (n === 1 ? "1 piktogram" : `${n} piktogrammer`),

    "dialog.name": "Navn",
    "dialog.cancel": "Annuller",
    "dialog.create": "Opret",
    "dialog.save": "Gem",
    "dialog.newTitle": "Ny sekvens",
    "dialog.renameTitle": "Omdøb sekvens",
    "dialog.deleteTitle": "Slet sekvens?",
    "dialog.deleteMessage": "»{name}« og dens {count} bliver slettet.",
    "dialog.delete": "Slet",

    "sequence.defaultName": "Sekvens {n}",
    "sequence.migratedName": "Min sekvens",
    "sequence.back": "Tilbage til samlinger",
    "sequence.missing": "Denne sekvens findes ikke længere.",
    "sequence.backLink": "Tilbage til mine samlinger",

    "pictogram.edit": "Ret tekst for {label}",
    "pictogram.label": "Tekst",
    "pictogram.bin": "Slip her for at slette",
    "pictogram.deleted": "»{label}« er slettet",
    "pictogram.undo": "Fortryd",
    "sequence.hint":
        "Træk for at flytte. Træk over i skraldespanden for at slette. Tryk på teksten for at rette den. Træk + for at indsætte imellem.",
    "sequence.hintDone":
        "Tryk på et billede, når det er klaret. Træk for at flytte, over i skraldespanden for at slette. Tryk på teksten for at rette den. Træk + for at indsætte imellem.",
    "progress.toggle": "Klaret: {label}",
    "progress.restart": "Start forfra",
    "dnd.instructions":
        "Tryk mellemrum for at samle piktogrammet op. Brug pil op og pil ned til at flytte det, mellemrum for at slippe det og Escape for at fortryde. Tryk Delete for at slette det.",
    "dnd.start": "Samlede {label} op, position {pos} af {total}.",
    "dnd.over": "{label} er over position {pos} af {total}.",
    "dnd.overBin": "{label} er over skraldespanden.",
    "dnd.end": "{label} er sluppet på position {pos} af {total}.",
    "dnd.endBin": "{label} er slettet.",
    "dnd.cancel": "Flytning annulleret. {label} er tilbage på sin plads.",
    "dnd.newStart": "Træk derhen, hvor de nye piktogrammer skal ind.",
    "dnd.newCancel": "Tilføjelse annulleret.",

    "add.button": "Tilføj piktogram",
    "add.title": "Tilføj et piktogram",
    "add.close": "Luk",
    "add.placeholder": "Søg efter piktogrammer…",
    "add.searchLabel": "Søg efter piktogrammer",
    "add.search": "Søg",
    "add.searching": "Søger",
    "add.failed": "Søgningen mislykkedes: {error}",
    "add.none": "Ingen piktogrammer fundet for »{query}«",
    "add.icon": "Vælg {text}",
    "add.addSelected": ({ n }) => (n === 1 ? "Tilføj 1 piktogram" : `Tilføj ${n} piktogrammer`),
    "add.clearSelection": "Fravælg alle",
    "add.hint":
        "ARASAAC har endnu ingen danske søgeord, så der søges på norsk og derefter engelsk. Du kan rette teksten på piktogrammet bagefter.",
    "add.resultsIn": "Resultater på {language}",
    "add.tab.pictograms": "Piktogram", // "Piktogrammer" is too wide for five tabs on a phone
    "add.tab.photos": "Fotos",
    "add.tab.own": "Eget billede",
    "add.tab.url": "Link",
    "add.tab.favorites": "Favoritter",
    "fav.title": "Favoritter",
    "fav.empty":
        "Ingen favoritter endnu. Tryk på stjernen på et søgeresultat eller på et kort i en sekvens for at gemme det her.",
    "fav.recent": "Senest brugt",
    "fav.toggle": "Favorit: {label}",
    "import.favorites": "Favoritter",
    "url.label": "Billedets adresse",
    "url.hint":
        "Indsæt webadressen på et billede. Det vises fra den hjemmeside hver gang, så det skal blive liggende, og hjemmesiden kan se, når det vises. Det kommer måske ikke med i PDF'er.",
    "url.https": "Kun adresser, der begynder med https://, virker.",
    "url.notPicture":
        "Der er intet billede på denne adresse. Åbn selve billedet (på en telefon: tryk længe på det og vælg »Åbn billede i ny fane«), og kopiér den adresse.",
    "url.loading": "Henter billedet",
    "add.photosHint": "Frit tilgængelige fotos og tegninger fra Wikimedia Commons.",

    "own.choose": "Tag foto eller vælg billede",
    "own.other": "Vælg et andet billede",
    "own.hint": "Billedet gemmes kun på denne enhed.",
    "own.crop": "Beskær til kvadrat",
    "own.add": "Tilføj",
    "own.preview": "Forhåndsvisning",
    "own.cropArea": "Vælg udsnit",
    "own.cropHint": "Træk for at flytte billedet. Knib eller brug skyderen for at zoome.",
    "own.zoom": "Zoom",
    "own.failed": "Billedet kunne ikke bruges: {error}",

    "print.orientation": "Papirretning",
    "print.portrait": "Stående",
    "print.landscape": "Liggende",
    "print.showTitle": "Vis titel",
    "print.wrap": "Ombryd sekvensen",
    "print.direction": "Sekvensens retning",
    "print.horizontal": "Vandret",
    "print.vertical": "Lodret",
    "print.perLine.horizontal": "Piktogrammer pr. række",
    "print.perLine.vertical": "Piktogrammer pr. kolonne",
    "print.fewer.horizontal": "Færre pr. række",
    "print.fewer.vertical": "Færre pr. kolonne",
    "print.more.horizontal": "Flere pr. række",
    "print.more.vertical": "Flere pr. kolonne",
    "print.auto": "Auto",
    "print.autoLabel": "Automatisk antal",
    "print.page": "Side {n} af {total}",
    "print.prev": "Forrige side",
    "print.next": "Næste side",
    "print.print": "Udskriv",
    "print.pdf": "Gem PDF",
    "print.pdfWorking": "Laver PDF…",
    "print.pdfFailed": "PDF'en kunne ikke laves: {error}",
    "print.preview": "Forhåndsvisning af udskrift",
    "print.empty": "Sekvensen er tom. Tilføj piktogrammer, før du udskriver.",

    "settings.title": "Indstillinger",
    "settings.language": "Sprog / Language",
    "settings.binSide": "Skraldespandens placering",
    "settings.binSideHelp": "Hvor skraldespanden vises, når du trækker et piktogram.",
    "settings.markDone": "Markér piktogrammer som klaret",
    "settings.markDoneHelp":
        "Tryk på et billede i en sekvens for at sætte flueben ved det. Klarede piktogrammer bliver mindre og blegere, indtil du trykker »Start forfra«.",
    "settings.left": "Venstre",
    "settings.right": "Højre",
    "storage.title": "Lagerplads",
    "storage.sequences": "Sekvenser og indstillinger: {used} af ca. {quota}",
    "storage.images": "Egne billeder: {used} af ca. {quota}",
    "storage.hint": "Alt gemmes kun i browseren på denne enhed.",
    "storage.saveFailed":
        "Ændringerne kunne ikke gemmes. Browserens lagerplads er fuld eller blokeret, så de forsvinder, når Picto lukkes.",
    "backup.title": "Backup",
    "backup.hint":
        "Gem en backup-fil med alle sekvenser, favoritter og dine egne billeder (ikke indstillinger), fx i Filer eller iCloud Drive. Med den kan du gendanne alt på en ny enhed.",
    "backup.save": "Gem backup",
    "backup.saving": "Gemmer…",
    "backup.restore": "Gendan fra backup…",

    "import.button": "Importér",
    "import.title.backup": "Gendan backup",
    "import.title.sequence": "Importér sekvens",
    "import.made": "Lavet {date}",
    "import.sequences": "Sekvenser",
    "import.pictograms": "Piktogrammer",
    "import.images": "Egne billeder",
    "import.skipped": ({ n }) =>
        `${n === 1 ? "1 piktogram springes" : `${n} piktogrammer springes`} over, fordi billedet mangler eller ikke er et sikkert (https) billede.`,
    "import.otherWebsites": ({ n }) =>
        `${n === 1 ? "1 billede vises" : `${n} billeder vises`} fra andre hjemmesider end ARASAAC og Wikimedia Commons. De hjemmesider kan se, når billederne vises.`,
    "import.add": "Tilføj",
    "import.addHint": "Tilføjes ved siden af dine nuværende sekvenser. Intet slettes.",
    "import.replace": "Erstat alt",
    "import.replaceTitle": "Erstat alt?",
    "import.replaceMessage": ({ n }) =>
        `${n === 1 ? "Din nuværende sekvens" : `Alle dine nuværende sekvenser (${n})`} slettes og erstattes af backuppen. Det kan ikke fortrydes.`,
    "import.done": ({ n }) => (n === 1 ? "1 sekvens er tilføjet." : `${n} sekvenser er tilføjet.`),
    "import.working": "Importerer…",
    "import.error.notPicto": "Det er ikke en Picto-fil.",
    "import.error.newerVersion": "Filen er lavet med en nyere version af Picto. Opdatér Picto og prøv igen.",
    "import.error.tooBig": "Filen er for stor.",
    "import.error.read": "Filen kunne ikke læses.",
    "import.error.save": "Billederne kunne ikke gemmes på enheden.",

    "share.button": "Del sekvens",
    "share.title": "Del »{name}«",
    "share.file": "Del som fil",
    "share.fileHint": "Med alle billeder. Modtageren importerer filen i sin Picto.",
    "share.working": "Laver fil…",
    "share.link": "Del som link",
    "share.linkHint":
        "Modtageren åbner linket og tilføjer sekvensen. Linket indeholder selve sekvensen – den sendes ikke til nogen server.",
    "share.linkLabel": "Link til sekvensen",
    "share.copy": "Kopiér link",
    "share.copied": "Linket er kopieret.",
    "share.shareLink": "Del link",
    "share.longLink":
        "Sekvensen har over {max} piktogrammer, så linket er meget langt. Nogle beskedapps afkorter lange links – virker linket ikke hos modtageren, så del som fil i stedet.",
    "share.qr": "QR-kode",
    "share.qrAlt": "QR-kode til linket",
    "share.qrHint": "Scan koden med kameraet på den anden telefon.",
    "share.qrTooLong": "Linket er for langt til en QR-kode. Kopiér linket eller del som fil i stedet.",
    "share.tooBigLink": "Sekvensen er for stor til et link. Del som fil i stedet.",
    "share.noLink": "Sekvenser med egne billeder kan ikke deles som link, fordi billederne er for store. Del som fil i stedet.",

    "link.title": "Tilføj sekvens",
    "link.question": ({ name, n }) =>
        `Vil du tilføje sekvensen »${name}« med ${n === 1 ? "1 piktogram" : `${n} piktogrammer`}?`,
    "link.invalid": "Linket er ugyldigt eller beskadiget.",
    "link.locked": "Redigering er låst. Lås op for at tilføje sekvensen.",
    "link.cancel": "Annuller",

    "settings.danger": "Farezone",
    "settings.deleteAll": "Slet alle data",
    "settings.deleteAllHelp":
        "Sletter alt, hvad Picto har gemt på enheden: sekvenser, egne billeder, markeringer og indstillinger. Gem en backup først, hvis du vil kunne få det tilbage.",
    "settings.cleared": "Alle data på enheden er slettet.",
    "settings.clearFailed": "Ikke alt kunne slettes. Prøv igen.",
    "settings.confirmTitle": "Slet alle data?",
    "settings.confirmMessage": ({ n }) =>
        `${n === 1 ? "Din sekvens" : `Alle ${n} sekvenser`}, dine egne billeder, markeringer og indstillinger bliver slettet fra enheden. Det kan ikke fortrydes.`,
    "settings.confirmButton": "Slet alt",

    "about.title": "Om Picto",
    "about.intro":
        "Picto er en lille webapp til hurtigt at lave korte rækker af piktogrammer som visuel støtte.",
    "about.audience": "Beregnet til børn (eller voksne) med (eller uden) særlige behov.",
    "about.attribution.before":
        "De piktografiske symboler tilhører Aragoniens regering og er skabt af Sergio Palao for ",
    "about.attribution.middle": ", som distribuerer dem under en ",
    "about.attribution.license": "Creative Commons BY-NC-SA",
    "about.attribution.after": "-licens.",
    "about.photos": "Fotos fra Wikimedia Commons",
    "about.logo": "Picto-logo",

    "privacy.title": "Databeskyttelse og privatliv",
    "privacy.onDevice.title": "Dine data bliver på enheden.",
    "privacy.onDevice.text":
        "Dine sekvenser, dine egne billeder og dine indstillinger gemmes kun i browseren på denne enhed. De sendes aldrig til en server – heller ikke til den server, der leverer Picto – og Picto har ingen brugerkonti.",
    "privacy.noTracking.title": "Ingen sporing.",
    "privacy.noTracking.text": "Picto bruger ikke cookies, analyseværktøjer eller reklamer.",
    "privacy.searches.title": "Søgninger.",
    "privacy.searches.text":
        "Når du søger, sendes kun søgeordet til ARASAAC (piktogrammer) eller Wikimedia Commons (fotos), og billederne hentes fra deres servere. Som ved ethvert besøg på en hjemmeside kan de se enhedens IP-adresse. Intet om dine sekvenser eller dine egne billeder sendes med.",
    "privacy.webPictures.title": "Billeder fra webadresser.",
    "privacy.webPictures.text":
        "Et billede, du tilføjer med dets adresse (fanen Link), hentes fra den hjemmeside, hver gang det vises, så hjemmesiden kan se enhedens IP-adresse. Adressen er en del af sekvensen og kommer med i backups og delte sekvenser. Får du en sekvens med sådanne billeder, siger Picto det, før du tilføjer den.",
    "privacy.printing.title": "Udskrift og PDF",
    "privacy.printing.text": "laves på enheden. En PDF deles kun, hvis du selv vælger at dele den.",
    "privacy.sharing.title": "Backup og deling.",
    "privacy.sharing.text":
        "Backup-filer og delte sekvenser laves på enheden, og du bestemmer selv, hvor de gemmes eller sendes hen. Et delt link indeholder selve sekvensen efter »#«, som browsere aldrig sender til en server.",
    "privacy.deleting.title": "Sletning.",
    "privacy.deleting.text":
        "»Ryd« under Indstillinger sletter alle sekvenser. Sletter du webstedets data i browseren, forsvinder alt, også dine egne billeder.",
    "about.createdBy": "Lavet af Mikkel Gade",
    "about.source": "Kildekoden på GitHub",
    "about.version": "Version {version}",
};

const en = {
    "language.name": "English",
    "language.nb": "Norwegian",
    "language.en": "English",

    "menu.open": "Open menu",
    "menu.collections": "My Picto collections",
    "menu.settings": "Settings",
    "menu.about": "About",

    "lock.label": "Lock editing",
    "lock.tooltipLocked": "Editing is locked. Press to unlock.",
    "lock.tooltipUnlocked": "Press to lock editing.",

    "list.sequences": "Sequences",
    "list.empty": "No sequences yet. Create one to start adding pictograms.",
    "list.emptyLocked": "No sequences yet. Unlock editing to create one.",
    "list.new": "New sequence",
    "list.rename": "Rename {name}",
    "list.delete": "Delete {name}",
    "list.print": "Print {name}",
    count: ({ n }) => (n === 1 ? "1 pictogram" : `${n} pictograms`),

    "dialog.name": "Name",
    "dialog.cancel": "Cancel",
    "dialog.create": "Create",
    "dialog.save": "Save",
    "dialog.newTitle": "New sequence",
    "dialog.renameTitle": "Rename sequence",
    "dialog.deleteTitle": "Delete sequence?",
    "dialog.deleteMessage": "“{name}” and its {count} will be deleted.",
    "dialog.delete": "Delete",

    "sequence.defaultName": "Sequence {n}",
    "sequence.migratedName": "My sequence",
    "sequence.back": "Back to collections",
    "sequence.missing": "This sequence doesn’t exist any more.",
    "sequence.backLink": "Back to my collections",

    "pictogram.edit": "Edit label of {label}",
    "pictogram.label": "Label",
    "pictogram.bin": "Drop here to delete",
    "pictogram.deleted": "“{label}” deleted",
    "pictogram.undo": "Undo",
    "sequence.hint": "Drag to reorder. Drag onto the bin to delete. Tap the text to edit it. Drag + to add in between.",
    "sequence.hintDone":
        "Tap a picture when it's done. Drag to reorder, onto the bin to delete. Tap the text to edit it. Drag + to add in between.",
    "progress.toggle": "Done: {label}",
    "progress.restart": "Start over",
    "dnd.instructions":
        "Press space to pick up the pictogram. Use the up and down arrows to move it, space to drop it and Escape to cancel. Press Delete to delete it.",
    "dnd.start": "Picked up {label}, position {pos} of {total}.",
    "dnd.over": "{label} is over position {pos} of {total}.",
    "dnd.overBin": "{label} is over the bin.",
    "dnd.end": "{label} dropped at position {pos} of {total}.",
    "dnd.endBin": "{label} deleted.",
    "dnd.cancel": "Move cancelled. {label} is back in its place.",
    "dnd.newStart": "Drag to where the new pictograms should go.",
    "dnd.newCancel": "Adding cancelled.",

    "add.button": "Add pictogram",
    "add.title": "Add a pictogram",
    "add.close": "Close",
    "add.placeholder": "Search pictograms…",
    "add.searchLabel": "Search pictograms",
    "add.search": "Search",
    "add.searching": "Searching",
    "add.failed": "Search failed: {error}",
    "add.none": "No pictograms found for “{query}”",
    "add.icon": "Select {text}",
    "add.addSelected": ({ n }) => (n === 1 ? "Add 1 pictogram" : `Add ${n} pictograms`),
    "add.clearSelection": "Clear",
    "add.hint": "",
    "add.resultsIn": "Results in {language}",
    "add.tab.pictograms": "Pictograms",
    "add.tab.photos": "Photos",
    "add.tab.own": "Own image",
    "add.tab.url": "Link",
    "add.tab.favorites": "Favorites",
    "fav.title": "Favorites",
    "fav.empty": "No favorites yet. Tap the star on a search result or on a card in a sequence to keep it here.",
    "fav.recent": "Recently used",
    "fav.toggle": "Favorite: {label}",
    "import.favorites": "Favorites",
    "url.label": "Picture address",
    "url.hint":
        "Paste the web address of a picture. It's shown from that website every time, so it must stay online, and the website can see when it's shown. It may be missing in PDFs.",
    "url.https": "Only addresses that start with https:// work.",
    "url.notPicture":
        "There's no picture at this address. Open the picture itself (on a phone: long-press it and choose “Open image in new tab”) and copy that address.",
    "url.loading": "Loading the picture",
    "add.photosHint": "Freely licensed photos and drawings from Wikimedia Commons.",

    "own.choose": "Take a photo or choose an image",
    "own.other": "Choose another image",
    "own.hint": "The image is stored on this device only.",
    "own.crop": "Crop to a square",
    "own.add": "Add",
    "own.preview": "Preview",
    "own.cropArea": "Choose the crop",
    "own.cropHint": "Drag to move the image. Pinch or use the slider to zoom.",
    "own.zoom": "Zoom",
    "own.failed": "Couldn't use the image: {error}",

    "print.orientation": "Orientation",
    "print.portrait": "Portrait",
    "print.landscape": "Landscape",
    "print.showTitle": "Show title",
    "print.wrap": "Wrap the sequence",
    "print.direction": "Sequence direction",
    "print.horizontal": "Horizontal",
    "print.vertical": "Vertical",
    "print.perLine.horizontal": "Pictograms per row",
    "print.perLine.vertical": "Pictograms per column",
    "print.fewer.horizontal": "Fewer per row",
    "print.fewer.vertical": "Fewer per column",
    "print.more.horizontal": "More per row",
    "print.more.vertical": "More per column",
    "print.auto": "Auto",
    "print.autoLabel": "Automatic number",
    "print.page": "Page {n} of {total}",
    "print.prev": "Previous page",
    "print.next": "Next page",
    "print.print": "Print",
    "print.pdf": "Save PDF",
    "print.pdfWorking": "Making PDF…",
    "print.pdfFailed": "Couldn't make the PDF: {error}",
    "print.preview": "Print preview",
    "print.empty": "This sequence is empty. Add pictograms before printing.",

    "settings.title": "Settings",
    "settings.language": "Language / Sprog",
    "settings.binSide": "Bin position",
    "settings.binSideHelp": "Where the bin appears while you drag a pictogram.",
    "settings.markDone": "Mark pictograms as done",
    "settings.markDoneHelp":
        "Tap a picture in a sequence to tick it off. Done pictograms get smaller and paler until you tap “Start over”.",
    "settings.left": "Left",
    "settings.right": "Right",
    "storage.title": "Storage",
    "storage.sequences": "Sequences and settings: {used} of about {quota}",
    "storage.images": "Own images: {used} of about {quota}",
    "storage.hint": "Everything is stored only in the browser on this device.",
    "storage.saveFailed":
        "Your changes couldn't be saved. The browser's storage is full or blocked, so they'll be lost when Picto is closed.",
    "backup.title": "Backup",
    "backup.hint":
        "Save a backup file with all sequences, favorites and your own images (not settings), for example in Files or iCloud Drive. With it you can restore everything on a new device.",
    "backup.save": "Save backup",
    "backup.saving": "Saving…",
    "backup.restore": "Restore from backup…",

    "import.button": "Import",
    "import.title.backup": "Restore backup",
    "import.title.sequence": "Import sequence",
    "import.made": "Made {date}",
    "import.sequences": "Sequences",
    "import.pictograms": "Pictograms",
    "import.images": "Own images",
    "import.skipped": ({ n }) =>
        `${n === 1 ? "1 pictogram is" : `${n} pictograms are`} left out because the picture is missing or isn't a secure (https) picture.`,
    "import.otherWebsites": ({ n }) =>
        `${n === 1 ? "1 picture is" : `${n} pictures are`} shown from websites other than ARASAAC and Wikimedia Commons. Those websites can see when the pictures are shown.`,
    "import.add": "Add",
    "import.addHint": "Added alongside your current sequences. Nothing is deleted.",
    "import.replace": "Replace everything",
    "import.replaceTitle": "Replace everything?",
    "import.replaceMessage": ({ n }) =>
        `${n === 1 ? "Your current sequence is" : `All your current sequences (${n}) are`} deleted and replaced by the backup. This can't be undone.`,
    "import.done": ({ n }) => (n === 1 ? "1 sequence added." : `${n} sequences added.`),
    "import.working": "Importing…",
    "import.error.notPicto": "This isn't a Picto file.",
    "import.error.newerVersion": "This file was made with a newer version of Picto. Update Picto and try again.",
    "import.error.tooBig": "The file is too big.",
    "import.error.read": "The file couldn't be read.",
    "import.error.save": "The images couldn't be saved on this device.",

    "share.button": "Share sequence",
    "share.title": "Share “{name}”",
    "share.file": "Share as file",
    "share.fileHint": "With all pictures. The receiver imports the file in their Picto.",
    "share.working": "Making file…",
    "share.link": "Share as link",
    "share.linkHint":
        "The receiver opens the link and adds the sequence. The link contains the sequence itself – it isn't sent to any server.",
    "share.linkLabel": "Link to the sequence",
    "share.copy": "Copy link",
    "share.copied": "Link copied.",
    "share.shareLink": "Share link",
    "share.longLink":
        "The sequence has more than {max} pictograms, so the link is very long. Some messaging apps cut long links – if the link doesn't work for the receiver, share as a file instead.",
    "share.qr": "QR code",
    "share.qrAlt": "QR code for the link",
    "share.qrHint": "Scan the code with the other phone's camera.",
    "share.qrTooLong": "The link is too long for a QR code. Copy the link or share as a file instead.",
    "share.tooBigLink": "The sequence is too big for a link. Share as a file instead.",
    "share.noLink": "Sequences with own images can't be shared as a link, because the images are too big. Share as a file instead.",

    "link.title": "Add sequence",
    "link.question": ({ name, n }) =>
        `Add the sequence “${name}” with ${n === 1 ? "1 pictogram" : `${n} pictograms`}?`,
    "link.invalid": "The link is invalid or damaged.",
    "link.locked": "Editing is locked. Unlock it to add the sequence.",
    "link.cancel": "Cancel",

    "settings.danger": "Danger zone",
    "settings.deleteAll": "Delete all data",
    "settings.deleteAllHelp":
        "Deletes everything Picto keeps on this device: sequences, own images, done marks and settings. Save a backup first if you may want it back.",
    "settings.cleared": "All data on this device has been deleted.",
    "settings.clearFailed": "Not everything could be deleted. Please try again.",
    "settings.confirmTitle": "Delete all data?",
    "settings.confirmMessage": ({ n }) =>
        `${n === 1 ? "Your sequence" : `All ${n} sequences`}, your own images, done marks and settings will be deleted from this device. This can't be undone.`,
    "settings.confirmButton": "Delete everything",

    "about.title": "About Picto",
    "about.intro":
        "Picto is a small web app for quickly making small sequences of pictograms for visual guidance.",
    "about.audience": "Intended for children (or adults) with (or without) special needs.",
    "about.attribution.before":
        "The pictographic symbols used are the property of the Government of Aragón and have been created by Sergio Palao for ",
    "about.attribution.middle": ", which distributes them under a ",
    "about.attribution.license": "Creative Commons BY-NC-SA",
    "about.attribution.after": " license.",
    "about.photos": "Photos from Wikimedia Commons",
    "about.logo": "Picto logo",

    "privacy.title": "Privacy and data protection",
    "privacy.onDevice.title": "Your data stays on this device.",
    "privacy.onDevice.text":
        "Your sequences, your own images and your settings are stored only in the browser on this device. They are never sent to a server – not even to the one that delivers Picto – and Picto has no user accounts.",
    "privacy.noTracking.title": "No tracking.",
    "privacy.noTracking.text": "Picto uses no cookies, analytics or ads.",
    "privacy.searches.title": "Searches.",
    "privacy.searches.text":
        "When you search, only the search word is sent to ARASAAC (pictograms) or Wikimedia Commons (photos), and the pictures are loaded from their servers. As with any visit to a website, they can see the device's IP address. Nothing about your sequences or your own images is sent.",
    "privacy.webPictures.title": "Pictures from web addresses.",
    "privacy.webPictures.text":
        "A picture you add by its address (the Link tab) is loaded from that website whenever it's shown, so the website can see the device's IP address. The address is part of the sequence, so it goes along in backups and shared sequences. If you receive a sequence with such pictures, Picto tells you before you add it.",
    "privacy.printing.title": "Printing and PDFs",
    "privacy.printing.text": "are made on the device. A PDF is only shared if you choose to share it.",
    "privacy.sharing.title": "Backups and sharing.",
    "privacy.sharing.text":
        "Backup files and shared sequences are made on the device, and you decide where they're kept or sent. A shared link contains the sequence itself after the “#”, which browsers never send to a server.",
    "privacy.deleting.title": "Deleting.",
    "privacy.deleting.text":
        "“Clear” in Settings deletes all sequences. Clearing this site's data in the browser removes everything, including your own images.",
    "about.createdBy": "Created by Mikkel Gade",
    "about.source": "Source code on GitHub",
    "about.version": "Version {version}",
};

export const STRINGS = { da, en };

export function translate(language, key, params = {}) {
    const value = STRINGS[language]?.[key] ?? STRINGS.en[key];
    if (value === undefined) return key;
    if (typeof value === "function") return value(params);
    return value.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
}
