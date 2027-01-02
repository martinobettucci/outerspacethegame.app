/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12 | docs/FLIGHT.md §1 | docs/GAME_BOOK.md §21 */
/** The two crafts with nobody aboard to answer: the probe, an automatic, and the personal ship, whose
 * only occupant is the Sovereign. The craft itself speaks, neither a person nor one of the peoples. */
export const en = {
  probe: {
    select: ["Probe link. No crew aboard.", "Survey channel. Awaiting command.", "Automatic probe. Link selected."],
    accept: ["Probe link. Command received.", "Survey channel. Signal accepted.", "Automatic probe. Input acknowledged."],
  },
  personal: {
    select: ["Your ship is listening, Sovereign.", "The helm is yours.", "This hull answers to you alone."],
    accept: ["The helm has your order.", "Your ship has heard you.", "Received. This hull knows your voice."],
  },
};

export const fr = {
  probe: {
    select: ["Liaison sonde. Personne à bord.", "Canal de relevé. Commande attendue.", "Sonde automatique. Liaison choisie."],
    accept: ["Liaison sonde. Commande reçue.", "Canal de relevé. Signal accepté.", "Sonde automatique. Entrée confirmée."],
  },
  personal: {
    select: ["Votre vaisseau vous écoute.", "La barre est à vous.", "Cette coque ne répond qu'à vous."],
    accept: ["La barre a votre ordre.", "Votre vaisseau a bien entendu.", "Reçu. Cette coque connaît votre voix."],
  },
};
