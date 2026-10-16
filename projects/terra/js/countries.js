/**
 * Geographic centres for the world's sovereign states.
 *
 * Kept local so country search is instant and still works if a third-party
 * geocoding service is unavailable. Coordinates are navigation targets rather
 * than legal border definitions.
 */
const ROWS = [
  ["Afghanistan","AF",33.9,67.7,"Asia"],["Albania","AL",41.2,20.2,"Europe"],
  ["Algeria","DZ",28,1.7,"Africa"],["Andorra","AD",42.5,1.6,"Europe"],
  ["Angola","AO",-11.2,17.9,"Africa"],["Antigua and Barbuda","AG",17.1,-61.8,"Americas"],
  ["Argentina","AR",-38.4,-63.6,"Americas"],["Armenia","AM",40.1,45,"Asia"],
  ["Australia","AU",-25.3,133.8,"Oceania"],["Austria","AT",47.5,14.6,"Europe"],
  ["Azerbaijan","AZ",40.1,47.6,"Asia"],["Bahamas","BS",25,-77.4,"Americas"],
  ["Bahrain","BH",25.9,50.6,"Asia"],["Bangladesh","BD",23.7,90.4,"Asia"],
  ["Barbados","BB",13.2,-59.5,"Americas"],["Belarus","BY",53.7,28,"Europe"],
  ["Belgium","BE",50.5,4.5,"Europe"],["Belize","BZ",17.2,-88.5,"Americas"],
  ["Benin","BJ",9.3,2.3,"Africa"],["Bhutan","BT",27.5,90.4,"Asia"],
  ["Bolivia","BO",-16.3,-63.6,"Americas"],["Bosnia and Herzegovina","BA",43.9,17.7,"Europe"],
  ["Botswana","BW",-22.3,24.7,"Africa"],["Brazil","BR",-14.2,-51.9,"Americas"],
  ["Brunei","BN",4.5,114.7,"Asia"],["Bulgaria","BG",42.7,25.5,"Europe"],
  ["Burkina Faso","BF",12.2,-1.6,"Africa"],["Burundi","BI",-3.4,29.9,"Africa"],
  ["Cabo Verde","CV",16,-24,"Africa"],["Cambodia","KH",12.6,105,"Asia"],
  ["Cameroon","CM",7.4,12.4,"Africa"],["Canada","CA",56.1,-106.3,"Americas"],
  ["Central African Republic","CF",6.6,20.9,"Africa"],["Chad","TD",15.5,18.7,"Africa"],
  ["Chile","CL",-35.7,-71.5,"Americas"],["China","CN",35.9,104.2,"Asia"],
  ["Colombia","CO",4.6,-74.3,"Americas"],["Comoros","KM",-11.9,43.9,"Africa"],
  ["Congo","CG",-0.2,15.8,"Africa"],["Costa Rica","CR",9.7,-83.8,"Americas"],
  ["Côte d’Ivoire","CI",7.5,-5.5,"Africa"],["Croatia","HR",45.1,15.2,"Europe"],
  ["Cuba","CU",21.5,-77.8,"Americas"],["Cyprus","CY",35.1,33.4,"Asia"],
  ["Czechia","CZ",49.8,15.5,"Europe"],["Democratic Republic of the Congo","CD",-4,21.8,"Africa"],
  ["Denmark","DK",56.3,9.5,"Europe"],["Djibouti","DJ",11.8,42.6,"Africa"],
  ["Dominica","DM",15.4,-61.4,"Americas"],["Dominican Republic","DO",18.7,-70.2,"Americas"],
  ["Ecuador","EC",-1.8,-78.2,"Americas"],["Egypt","EG",26.8,30.8,"Africa"],
  ["El Salvador","SV",13.8,-88.9,"Americas"],["Equatorial Guinea","GQ",1.7,10.3,"Africa"],
  ["Eritrea","ER",15.2,39.8,"Africa"],["Estonia","EE",58.6,25,"Europe"],
  ["Eswatini","SZ",-26.5,31.5,"Africa"],["Ethiopia","ET",9.1,40.5,"Africa"],
  ["Fiji","FJ",-17.7,178.1,"Oceania"],["Finland","FI",61.9,25.7,"Europe"],
  ["France","FR",46.2,2.2,"Europe"],["Gabon","GA",-0.8,11.6,"Africa"],
  ["Gambia","GM",13.4,-15.3,"Africa"],["Georgia","GE",42.3,43.4,"Asia"],
  ["Germany","DE",51.2,10.5,"Europe"],["Ghana","GH",7.9,-1,"Africa"],
  ["Greece","GR",39.1,21.8,"Europe"],["Grenada","GD",12.3,-61.6,"Americas"],
  ["Guatemala","GT",15.8,-90.2,"Americas"],["Guinea","GN",9.9,-9.7,"Africa"],
  ["Guinea-Bissau","GW",11.8,-15.2,"Africa"],["Guyana","GY",4.9,-58.9,"Americas"],
  ["Haiti","HT",19,-72.3,"Americas"],["Honduras","HN",15.2,-86.2,"Americas"],
  ["Hungary","HU",47.2,19.5,"Europe"],["Iceland","IS",65,-19,"Europe"],
  ["India","IN",20.6,79,"Asia"],["Indonesia","ID",-0.8,113.9,"Asia"],
  ["Iran","IR",32.4,53.7,"Asia"],["Iraq","IQ",33.2,43.7,"Asia"],
  ["Ireland","IE",53.4,-8.2,"Europe"],["Israel","IL",31,34.9,"Asia"],
  ["Italy","IT",41.9,12.6,"Europe"],["Jamaica","JM",18.1,-77.3,"Americas"],
  ["Japan","JP",36.2,138.3,"Asia"],["Jordan","JO",30.6,36.2,"Asia"],
  ["Kazakhstan","KZ",48,66.9,"Asia"],["Kenya","KE",0,37.9,"Africa"],
  ["Kiribati","KI",1.9,-157.4,"Oceania"],["Kosovo","XK",42.6,20.9,"Europe"],
  ["Kuwait","KW",29.3,47.5,"Asia"],["Kyrgyzstan","KG",41.2,74.8,"Asia"],
  ["Laos","LA",19.9,102.5,"Asia"],["Latvia","LV",56.9,24.6,"Europe"],
  ["Lebanon","LB",33.9,35.9,"Asia"],["Lesotho","LS",-29.6,28.2,"Africa"],
  ["Liberia","LR",6.4,-9.4,"Africa"],["Libya","LY",26.3,17.2,"Africa"],
  ["Liechtenstein","LI",47.2,9.6,"Europe"],["Lithuania","LT",55.2,23.9,"Europe"],
  ["Luxembourg","LU",49.8,6.1,"Europe"],["Madagascar","MG",-18.8,46.9,"Africa"],
  ["Malawi","MW",-13.3,34.3,"Africa"],["Malaysia","MY",4.2,102,"Asia"],
  ["Maldives","MV",3.2,73.2,"Asia"],["Mali","ML",17.6,-4,"Africa"],
  ["Malta","MT",35.9,14.4,"Europe"],["Marshall Islands","MH",7.1,171.2,"Oceania"],
  ["Mauritania","MR",21,-10.9,"Africa"],["Mauritius","MU",-20.3,57.6,"Africa"],
  ["Mexico","MX",23.6,-102.6,"Americas"],["Micronesia","FM",7.4,150.6,"Oceania"],
  ["Moldova","MD",47.4,28.4,"Europe"],["Monaco","MC",43.7,7.4,"Europe"],
  ["Mongolia","MN",46.9,103.8,"Asia"],["Montenegro","ME",42.7,19.4,"Europe"],
  ["Morocco","MA",31.8,-7.1,"Africa"],["Mozambique","MZ",-18.7,35.5,"Africa"],
  ["Myanmar","MM",21.9,96,"Asia"],["Namibia","NA",-23,18.5,"Africa"],
  ["Nauru","NR",-0.5,166.9,"Oceania"],["Nepal","NP",28.4,84.1,"Asia"],
  ["Netherlands","NL",52.1,5.3,"Europe"],["New Zealand","NZ",-40.9,174.9,"Oceania"],
  ["Nicaragua","NI",12.9,-85.2,"Americas"],["Niger","NE",17.6,8.1,"Africa"],
  ["Nigeria","NG",9.1,8.7,"Africa"],["North Korea","KP",40.3,127.5,"Asia"],
  ["North Macedonia","MK",41.6,21.7,"Europe"],["Norway","NO",60.5,8.5,"Europe"],
  ["Oman","OM",21.5,55.9,"Asia"],["Pakistan","PK",30.4,69.3,"Asia"],
  ["Palau","PW",7.5,134.6,"Oceania"],["Palestine","PS",31.9,35.2,"Asia"],
  ["Panama","PA",8.5,-80.8,"Americas"],["Papua New Guinea","PG",-6.3,144,"Oceania"],
  ["Paraguay","PY",-23.4,-58.4,"Americas"],["Peru","PE",-9.2,-75,"Americas"],
  ["Philippines","PH",12.9,121.8,"Asia"],["Poland","PL",51.9,19.1,"Europe"],
  ["Portugal","PT",39.4,-8.2,"Europe"],["Qatar","QA",25.4,51.2,"Asia"],
  ["Romania","RO",45.9,25,"Europe"],["Russia","RU",61.5,105.3,"Europe / Asia"],
  ["Rwanda","RW",-1.9,29.9,"Africa"],["Saint Kitts and Nevis","KN",17.4,-62.8,"Americas"],
  ["Saint Lucia","LC",13.9,-61,"Americas"],["Saint Vincent and the Grenadines","VC",13,-61.3,"Americas"],
  ["Samoa","WS",-13.8,-172.1,"Oceania"],["San Marino","SM",43.9,12.5,"Europe"],
  ["São Tomé and Príncipe","ST",0.2,6.6,"Africa"],["Saudi Arabia","SA",23.9,45.1,"Asia"],
  ["Senegal","SN",14.5,-14.5,"Africa"],["Serbia","RS",44,21,"Europe"],
  ["Seychelles","SC",-4.7,55.5,"Africa"],["Sierra Leone","SL",8.5,-11.8,"Africa"],
  ["Singapore","SG",1.4,103.8,"Asia"],["Slovakia","SK",48.7,19.7,"Europe"],
  ["Slovenia","SI",46.2,15,"Europe"],["Solomon Islands","SB",-9.6,160.2,"Oceania"],
  ["Somalia","SO",5.2,46.2,"Africa"],["South Africa","ZA",-30.6,22.9,"Africa"],
  ["South Korea","KR",35.9,127.8,"Asia"],["South Sudan","SS",6.9,31.3,"Africa"],
  ["Spain","ES",40.5,-3.7,"Europe"],["Sri Lanka","LK",7.9,80.8,"Asia"],
  ["Sudan","SD",12.9,30.2,"Africa"],["Suriname","SR",3.9,-56,"Americas"],
  ["Sweden","SE",60.1,18.6,"Europe"],["Switzerland","CH",46.8,8.2,"Europe"],
  ["Syria","SY",34.8,39,"Asia"],["Taiwan","TW",23.7,121,"Asia"],
  ["Tajikistan","TJ",38.9,71.3,"Asia"],["Tanzania","TZ",-6.4,34.9,"Africa"],
  ["Thailand","TH",15.9,101,"Asia"],["Timor-Leste","TL",-8.9,125.7,"Asia"],
  ["Togo","TG",8.6,0.8,"Africa"],["Tonga","TO",-21.2,-175.2,"Oceania"],
  ["Trinidad and Tobago","TT",10.7,-61.2,"Americas"],["Tunisia","TN",33.9,9.5,"Africa"],
  ["Türkiye","TR",39,35.2,"Asia / Europe"],["Turkmenistan","TM",39,59.6,"Asia"],
  ["Tuvalu","TV",-7.1,177.6,"Oceania"],["Uganda","UG",1.4,32.3,"Africa"],
  ["Ukraine","UA",48.4,31.2,"Europe"],["United Arab Emirates","AE",23.4,53.8,"Asia"],
  ["United Kingdom","GB",55.4,-3.4,"Europe"],["United States","US",39.8,-98.6,"Americas"],
  ["Uruguay","UY",-32.5,-55.8,"Americas"],["Uzbekistan","UZ",41.4,64.6,"Asia"],
  ["Vanuatu","VU",-15.4,167,"Oceania"],["Vatican City","VA",41.9,12.5,"Europe"],
  ["Venezuela","VE",6.4,-66.6,"Americas"],["Vietnam","VN",14.1,108.3,"Asia"],
  ["Yemen","YE",15.6,48.5,"Asia"],["Zambia","ZM",-13.1,27.8,"Africa"],
  ["Zimbabwe","ZW",-19,29.2,"Africa"],
];

const ALIASES = {
  BO: "plurinational state", BN: "brunei darussalam", CI: "ivory coast cote d'ivoire",
  CD: "drc congo kinshasa", CG: "republic of the congo congo brazzaville",
  CZ: "czech republic", GB: "uk britain great britain england",
  IR: "islamic republic of persia", KP: "dprk", KR: "republic of korea",
  LA: "lao", MD: "republic of moldova", MK: "macedonia",
  MM: "burma", PS: "palestinian territories", RU: "russian federation",
  SZ: "swaziland", TL: "east timor", TR: "turkey", TZ: "united republic of tanzania",
  US: "usa america united states of america", VA: "holy see", VE: "bolivarian republic",
  VN: "viet nam",
};

function fold(value) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();
}

export const COUNTRIES = ROWS.map(([name, code, lat, lon, region]) => ({
  name, code, lat, lon, region,
  search: fold(`${name} ${code} ${ALIASES[code] || ""}`),
}));

/**
 * Prefix matches lead, then word-prefix, then contains. That keeps "United
 * States" ahead of "Micronesia" for "united" while still finding aliases.
 */
export function searchCountries(query, limit = 6) {
  const q = fold(query).trim();
  if (!q) return [];
  return COUNTRIES
    .map((country) => {
      const name = fold(country.name);
      let score = 3;
      if (name.startsWith(q) || country.code.toLocaleLowerCase() === q) score = 0;
      else if (name.split(/\s+/).some((word) => word.startsWith(q))) score = 1;
      else if (country.search.includes(q)) score = 2;
      return { country, score };
    })
    .filter((item) => item.score < 3)
    .sort((a, b) => a.score - b.score || a.country.name.localeCompare(b.country.name))
    .slice(0, limit)
    .map((item) => item.country);
}
