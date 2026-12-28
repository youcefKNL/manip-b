// Valeurs relevées à la main sur la notice technique B-531 (édition août 2026), voies 1bis et 2bis,
// uniquement ce qui s'adresse aux trains en sens normal. Le PDF lui-même ne doit pas entrer dans ce dossier.
// PK en kilomètres. (RR) = rappel 60, RR = rappel 30, (R) = ralentissement 60, R = ralentissement 30.
// vr : signal à visibilité réduite (astérisque sur la notice).
export const NOTICE = {
  aller: { // voie 1bis, PK croissants
    cale: [[12.929, 411.8], [16.188, 'fin']], // correspondance entre PK et abscisse du tracé
    sig: [
      { pk: 12.929, ref: '5485', type: 'carre', etats: 'C S (RR) A VL' }, { pk: 13.316, ref: '5489', etats: 'S A VL' }, { pk: 13.588, ref: '5493', etats: 'S A VL' },
      { pk: 14.033, ref: '5495', etats: 'S A VL' }, { pk: 14.518, ref: '5497', etats: 'S A VL', vr: 1 }, { pk: 14.907, ref: '5499', etats: 'S A VL' },
      { pk: 15.179, ref: '4801', etats: 'S A VL' }, { pk: 15.487, ref: '4803', etats: 'S A R VL' }, { pk: 15.791, ref: '4805', type: 'carre', etats: 'C S RR A' }],
    pan: [[12.941, 'Z'], [12.941, '70'], [14.512, '60'], [14.626, 'Z']],
    vit: [[12.941, 70], [14.626, 60]],
    // fin de chaque déclivité et valeur en pour mille, positif = rampe vers Robinson
    pentes: [12.593, [12.689, 14.4], [12.884, 3.2], [13.014, 20.5], [13.214, 18.7], [13.842, 19.7], [13.913, 3.5], [14.014, 0], [14.104, -8.5], [14.289, -21.1], [14.370, -8], [14.502, 0], [14.657, 18.3], [14.723, 3.2], [14.773, 2.4], [14.834, 3.4], [14.898, 5.5], [15.024, 18.4], [15.223, 19.7], [15.322, 16.4], [15.523, 14.1], [15.626, 13.7], [15.724, 15], [15.824, 18.8], [15.944, 15], [16.097, 0], [16.191, 2]]
  },
  retour: { // voie 2bis, PK décroissants
    cale: [[15.943, 239.9], [12.446, 3738.5]],
    sig: [
      { pk: 15.943, ref: '4824', type: 'carre', etats: 'C S RR A VL' }, { pk: 15.556, ref: '4814', etats: 'S A VL', vr: 1 }, { pk: 15.072, ref: '4812', etats: 'S A VL' },
      { pk: 14.660, ref: '4810', etats: 'S A VL' }, { pk: 14.398, ref: '4808', etats: 'S A VL', vr: 1 }, { pk: 14.139, ref: '4806', etats: 'S A VL', vr: 1 },
      { pk: 13.771, ref: '4804', etats: 'S (R) A VL' }, { pk: 13.375, ref: '5488', type: 'carre', etats: 'C (RR) A VL' }, { pk: 12.678, ref: '5482', type: 'carre', etats: 'C S A R VL' }, { pk: 12.446, ref: '5480', type: 'carre', etats: 'C S RR A VL' }],
    pan: [[15.943, 'Z'], [15.943, '70'], [15.803, 'Z'], [15.803, '70'], [15.572, 'LM'], [15.072, '60'], [14.935, 'Z'], [14.656, 'Z'], [14.656, '70'], [13.796, 'PA'], [13.212, 'PE'], [13.100, 'PF'], [13.081, '60'], [12.960, 'Z'], [12.544, 'Z'], [12.544, '60']],
    vit: [[15.943, 70], [14.935, 60], [14.656, 70], [12.960, 60]],
    pentes: [12.312, [12.386, 16.5], [12.482, 10.4], [12.551, 11], [12.617, 0], [12.709, 13.4], [12.811, 3.2], [12.884, 2.8], [13.014, 19.9], [13.219, 19.4], [13.666, 19.6], [13.786, 19.4], [13.913, 3.5], [14.014, 0], [14.104, -8.5], [14.289, -21.1], [14.370, -8], [14.502, 0], [14.671, 18.3], [14.743, 1.5], [14.906, 3.7], [15.212, 19.6], [15.322, 16], [15.523, 14.3], [15.626, 14.1], [15.724, 15], [15.809, 17.7], [16.191, 0]]
  }
}
// Ouvrages : PI = la voie passe au-dessus, PS = la voie passe dessous
export const OUVRAGES = [['Rue des Blagis', 12.809, 'PI'], ['Rue de Bagneux', 13.595, 'PS'], ['Sentier de Paris', 13.756, 'PS'], ['Av. Raymond Poincaré', 13.898, 'PS'], ['Rue J. L. Sinet', 14.016, 'PS'], ['Rue des Coudray', 14.179, 'PI'], ['Av. Jean Perrin', 14.345, 'PI'], ['Rue des Potiers', 14.572, 'PI'], ['Av. des Lombards', 14.754, 'PS'], ['Rue J. N. Pelnard', 14.921, 'PS'], ['Rue Augustin Claude', 15.285, 'PS'], ['Av. Paul Langevin', 15.672, 'PI'], ['Avenue de la Gare', 15.834, 'PI']]
