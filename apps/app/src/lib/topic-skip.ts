// "Spring emnet over" låser interviewets knapper, til emnet er væk fra listen:
// ændringen er gemt, og historien er hentet igen uden det. Bagefter hentes
// resten af bogen (fremskridt, svar og stemme) også igen, men det venter
// knapperne ikke på, så et kald, der er langsomt eller ikke svarer, ikke
// holder dem grå (#115). kept er de emner, bogen beholder, og shown dem,
// listen viser.
export function skipUnderway(pending: boolean, kept: string[], shown: string[]): boolean {
  return pending && shown.some((key) => !kept.includes(key));
}
