/* Zestaw znaków ze zdjęcia znaki.jpg. Grafiki: lokalne pliki wektorowe SVG. */
window.SIGN_CATEGORIES = {
  warning: { name: 'Ostrzegawcze', color: '#f3bb50', description: 'Zauważ niebezpieczeństwo', icon: 'warning' },
  prohibition: { name: 'Zakazu', color: '#f47f83', description: 'Poznaj ograniczenia', icon: 'ban' },
  mandatory: { name: 'Nakazu', color: '#81a9ff', description: 'Wybierz właściwy kierunek', icon: 'arrowUp' }
};
const warningRows = [
  [
    ['Niebezpieczny zakręt w prawo'],
    ['Niebezpieczny zakręt w lewo'],
    ['Niebezpieczne zakręty – pierwszy w prawo'],
    ['Niebezpieczne zakręty – pierwszy w lewo'],
    ['Skrzyżowanie dróg']
  ],
  [
    ['Skrzyżowanie z drogą podporządkowaną występującą po obu stronach'],
    ['Skrzyżowanie z drogą podporządkowaną występującą po prawej stronie'],
    ['Skrzyżowanie z drogą podporządkowaną występującą po lewej stronie'],
    ['Wlot drogi jednokierunkowej z prawej strony'],
    ['Wlot drogi jednokierunkowej z lewej strony']
  ],
  [
    ['Ustąp pierwszeństwa'],
    ['Skrzyżowanie o ruchu okrężnym'],
    ['Przejazd kolejowy z zaporami'],
    ['Przejazd kolejowy bez zapór'],
    ['Nierówna droga']
  ],
  [
    ['Próg zwalniający'],
    ['Zwężenie jezdni – dwustronne'],
    ['Zwężenie jezdni – prawostronne'],
    ['Zwężenie jezdni – lewostronne'],
    ['Roboty na drodze']
  ],
  [
    ['Śliska jezdnia'],
    ['Przejście dla pieszych'],
    ['Dzieci'],
    ['Sygnały świetlne'],
    ['Inne niebezpieczeństwo']
  ],
  [
    ['Odcinek jezdni o ruchu dwukierunkowym'],
    ['Tramwaj'],
    ['Niebezpieczny zjazd'],
    ['Stromy podjazd'],
    ['Rowerzyści']
  ]
];
const prohibitionRows = [
  [
    ['Zakaz ruchu w obu kierunkach'],
    ['Zakaz wjazdu'],
    ['Zakaz wjazdu rowerów'],
    ['Zakaz ruchu pieszych'],
    ['STOP']
  ],
  [
    ['Zakaz skręcania w lewo'],
    ['Zakaz skręcania w prawo'],
    ['Zakaz zawracania'],
    ['Koniec zakazu zawracania'],
    ['Koniec zakazów']
  ],
  [
    ['Zakaz zatrzymywania się'],
    ['Pierwszeństwo dla nadjeżdżających z przeciwka'],
    ['Ograniczenie prędkości do 50 km/h'],
    ['Koniec ograniczenia prędkości'],
    ['Zakaz postoju']
  ]
];
const mandatoryRows = [
  [
    ['Nakaz jazdy w prawo przed znakiem'],
    ['Nakaz jazdy w prawo za znakiem'],
    ['Nakaz jazdy w lewo przed znakiem'],
    ['Nakaz jazdy w lewo za znakiem'],
    ['Nakaz jazdy prosto']
  ],
  [
    ['Nakaz jazdy prosto lub w prawo'],
    ['Nakaz jazdy prosto lub w lewo'],
    ['Nakaz jazdy w prawo lub w lewo'],
    ['Nakaz jazdy z prawej strony znaku'],
    ['Nakaz jazdy z lewej strony znaku']
  ],
  [
    ['Ruch okrężny'],
    ['Droga dla rowerów'],
    ['Koniec drogi dla rowerów'],
    ['Droga dla pieszych'],
    ['Koniec drogi dla pieszych']
  ]
];
window.SIGNS = [
  ...warningRows.flat().map(([name], i) => ({ id: `w${i + 1}`, category: 'warning', name, image: `assets/signs/w${i + 1}.svg` })),
  ...prohibitionRows.flat().map(([name], i) => ({ id: `p${i + 1}`, category: 'prohibition', name, image: `assets/signs/p${i + 1}.svg` })),
  ...mandatoryRows.flat().map(([name], i) => ({ id: `m${i + 1}`, category: 'mandatory', name, image: `assets/signs/m${i + 1}.svg` }))
];
