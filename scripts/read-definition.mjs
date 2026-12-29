/** Reads a National Cancer Institute definition for two things: what kind of drug it is and what it's made of. Targets are not read this way: the wording is too varied to trust. */
const strip = (s) => { let p; do { p = s; s = s.replace(/\s*\([^()]*\)/g, ""); } while (s !== p); return s.replace(/\s*\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim(); };
const CLASS = [
  [/antibody[- ]drug conjugate|\bADC\b|antibod.*conjugated.*(cytotoxic|auristatin|maytansin|calicheamicin|ozogamicin|toxin)|immunoconjugate/i, "antibody-drug conjugate"], [/chimeric antigen receptor|\bCAR[- ]T/i, "CAR-T cell therapy"],
  [/tri-?specific/i, "trispecific antibody"], [/bi-?specific|dual-?variable|tetravalent.*antibod/i, "bispecific antibody"], [/antibody fragment|\bFab\b|nanobody|single-domain/i, "antibody fragment"],
  [/fusion (protein|molecule)|immunoadhesin|domains? .*fused to/i, "fusion protein"], [/monoclonal (antibod|immunoglobulin)|chimeric [\w/ ]*antibod|immunoglobulin G\d,? .*antibod|\bIgG\d? .*antibod/i, "monoclonal antibody"], [/vaccine/i, "vaccine"],
  [/small[- ]interfering|\bsiRNA\b/i, "siRNA medicine"], [/antisense/i, "antisense medicine"], [/messenger RNA|\bmRNA[- ](based|encoded)/i, "mRNA medicine"],
  [/adeno-?associated|gene therapy|oncolytic|viral vector|lentivir/i, "gene therapy"], [/population of .*cells|preparation of .*cells|(autologous|allogeneic).*cells/i, "cell therapy"],
  [/radio(conjugate|ligand|pharmaceutical|immuno)|lutetium|actinium/i, "radioactive medicine"], [/PROTAC|proteolysis targeting|hetero-?bifunctional|protein degrader/i, "protein degrader"],
  [/recombinant.*(enzyme|protein|form|hormone|insulin|cytokine|factor)|pegylated|immune globulin|immunoglobulin/i, "protein medicine"], [/homologous to (native )?human GLP|identical to human uroguanylin/i, "peptide"], [/peptide/i, "peptide"],
];
export function parse(def) {
  const first = def.split(/\.\s+(?:Upon|Following|After|[A-Z])/)[0].replace(/\s+/g, " "), f = strip(first);
  if (/^(Preparations containing|The administration|A blood product|Any )/.test(f)) return null;
  let t = CLASS.find(([re]) => re.test(f))?.[1] ?? null;
  const chem = /small molecule|synthetic|inhibitor|agonist|antagonist|salt|derivative|analogue?|blocker|modulator|prodrug|antibiotic|azole|oxide/i.test(f);
  if (t === "peptide" && !/homologous to|identical to/i.test(f) && /non-?peptid|peptidase|polypeptide|peptidomimetic|peptide-\d|peptide receptor|related peptide/i.test(f) && !/(^|\s)(cyclic|synthetic|modified)[\w\s-]*peptide\b(?!-)/i.test(f)) t = null;
  // Hormone copies are described like small molecules, so they are left for ChEMBL to name.
  if (!t && /GIPR?|GLP-?1|amylin|glucagon/i.test(first) && !/non-?peptide|small molecule|orally/i.test(f)) return null;
  if (!t && chem && !/recombinant|antibod|cell-derived|plasma|extract/i.test(f)) t = "small molecule";
  if (!t) return null;
  // What it's made of
  let made = null; const ig = f.match(/\b(?:IgG|immunoglobulin G)-?(\d)?/i), kind = f.match(/fully human|humanized|chimeric|\bhuman(?= (?:monoclonal|immunoglobulin|IgG|Ig))/i)?.[0].toLowerCase(), ab = `${kind ? kind + " " : ""}${ig?.[1] ? `IgG${ig[1]} ` : ""}antibody`;
  if (t === "antibody-drug conjugate") { const pay = first.match(/monomethyl auristatin [EF]|deruxtecan|exatecan|belotecan|maytansinoid|calicheamicin|topoisomerase I inhibitor/i)?.[0]; made = `${ab} linked to a cell-killing drug${pay ? ` (${pay})` : ""}`; }
  else if (t === "monoclonal antibody" || /specific antibody/.test(t)) made = kind || ig?.[1] ? ab : null;
  else if (t === "fusion protein") made = /Fc/.test(f) ? "a protein joined to part of an antibody (Fc)" : null;
  else if (t === "CAR-T cell therapy") made = /allogeneic/i.test(f) ? "donor T cells, engineered to find their target" : /autologous/i.test(f) ? "the patient’s own T cells, engineered to find their target" : null;
  else if (t === "cell therapy") made = /stem cell-derived/i.test(f) ? "cells grown from donor stem cells" : /autologous/i.test(f) ? "the patient’s own cells" : /allogeneic/i.test(f) ? "donor cells" : null;
  else if (t === "small molecule" || t.startsWith("protein degr")) made = "a chemical compound, not a protein";
  else if (t === "siRNA medicine") made = "short double-stranded RNA"; else if (t === "antisense medicine") made = "a short strand of modified genetic code"; else if (t === "mRNA medicine") made = "messenger RNA";
  else if (t === "protein medicine" && /recombinant/i.test(f)) made = "a lab-made (recombinant) protein";
  else if (t === "peptide") made = "a short chain of amino acids";
  return { t, m: made && (/^(the|a|an|cells|donor|short|messenger)\b/.test(made) ? made : `${/^[aeiou]/i.test(made) ? "an" : "a"} ${made}`) };
}
