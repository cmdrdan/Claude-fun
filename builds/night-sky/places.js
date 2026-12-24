/* Places to stand: name, country, latitude, longitude (north and east positive), time zone, kind of land. */
(function (root) {
  'use strict';
  const P = `Greenwich|England|51.4769|0|Europe/London|green
Aberdeen|Scotland|57.1497|-2.0943|Europe/London|green
Accra|Ghana|5.6037|-0.1870|Africa/Accra|palm
Addis Ababa|Ethiopia|9.0250|38.7469|Africa/Addis_Ababa|dry
Alice Springs|Australia|-23.6980|133.8807|Australia/Darwin|desert
Amsterdam|Netherlands|52.3676|4.9041|Europe/Amsterdam|green
Anchorage|United States|61.2181|-149.9003|America/Anchorage|fir
Antananarivo|Madagascar|-18.8792|47.5079|Indian/Antananarivo|palm
Athens|Greece|37.9838|23.7275|Europe/Athens|dry
Auckland|New Zealand|-36.8485|174.7633|Pacific/Auckland|green
Baghdad|Iraq|33.3152|44.3661|Asia/Baghdad|desert
Bangkok|Thailand|13.7563|100.5018|Asia/Bangkok|palm
Beijing|China|39.9042|116.4074|Asia/Shanghai|green
Berlin|Germany|52.5200|13.4050|Europe/Berlin|green
Bogot\u00e1|Colombia|4.7110|-74.0721|America/Bogota|green
Brisbane|Australia|-27.4698|153.0251|Australia/Brisbane|palm
Buenos Aires|Argentina|-34.6037|-58.3816|America/Argentina/Buenos_Aires|green
Burgos|Spain|42.3439|-3.6969|Europe/Madrid|dry
Cairo|Egypt|30.0444|31.2357|Africa/Cairo|desert
Cape Town|South Africa|-33.9249|18.4241|Africa/Johannesburg|dry
Caracas|Venezuela|10.4806|-66.9036|America/Caracas|palm
Chicago|United States|41.8781|-87.6298|America/Chicago|green
Christchurch|New Zealand|-43.5321|172.6362|Pacific/Auckland|green
Copenhagen|Denmark|55.6761|12.5683|Europe/Copenhagen|green
Dakar|Senegal|14.7167|-17.4677|Africa/Dakar|dry
Dallas|United States|32.7767|-96.7970|America/Chicago|green
Dar es Salaam|Tanzania|-6.7924|39.2083|Africa/Dar_es_Salaam|palm
Darwin|Australia|-12.4634|130.8456|Australia/Darwin|palm
Denver|United States|39.7392|-104.9903|America/Denver|fir
Dhaka|Bangladesh|23.8103|90.4125|Asia/Dhaka|palm
Dubai|United Arab Emirates|25.2048|55.2708|Asia/Dubai|desert
Dublin|Ireland|53.3498|-6.2603|Europe/Dublin|green
Edinburgh|Scotland|55.9533|-3.1883|Europe/London|green
Edmonton|Canada|53.5461|-113.4938|America/Edmonton|fir
Halifax|Canada|44.6488|-63.5752|America/Halifax|fir
Hanoi|Vietnam|21.0278|105.8342|Asia/Bangkok|palm
Havana|Cuba|23.1136|-82.3666|America/Havana|palm
Helsinki|Finland|60.1699|24.9384|Europe/Helsinki|fir
Hobart|Australia|-42.8821|147.3272|Australia/Hobart|green
Hong Kong|China|22.3193|114.1694|Asia/Hong_Kong|palm
Honolulu|United States|21.3069|-157.8583|Pacific/Honolulu|palm
Istanbul|Turkey|41.0082|28.9784|Europe/Istanbul|green
Jakarta|Indonesia|-6.2088|106.8456|Asia/Jakarta|palm
Jerusalem|Israel and Palestine|31.7683|35.2137|Asia/Jerusalem|dry
Johannesburg|South Africa|-26.2041|28.0473|Africa/Johannesburg|dry
Kabul|Afghanistan|34.5553|69.2075|Asia/Kabul|desert
Karachi|Pakistan|24.8607|67.0011|Asia/Karachi|desert
Kathmandu|Nepal|27.7172|85.3240|Asia/Kathmandu|fir
Kinshasa|DR Congo|-4.4419|15.2663|Africa/Kinshasa|palm
Kolkata|India|22.5726|88.3639|Asia/Kolkata|palm
Kyiv|Ukraine|50.4501|30.5234|Europe/Kyiv|green
La Paz|Bolivia|-16.4897|-68.1193|America/La_Paz|desert
Lagos|Nigeria|6.5244|3.3792|Africa/Lagos|palm
Lima|Peru|-12.0464|-77.0428|America/Lima|desert
Lisbon|Portugal|38.7223|-9.1393|Europe/Lisbon|dry
London|England|51.5074|-0.1278|Europe/London|green
Longyearbyen|Svalbard|78.2232|15.6267|Arctic/Longyearbyen|ice
Los Angeles|United States|34.0522|-118.2437|America/Los_Angeles|dry
Lusaka|Zambia|-15.3875|28.3228|Africa/Lusaka|dry
Luxor|Egypt|25.6872|32.6396|Africa/Cairo|desert
Madrid|Spain|40.4168|-3.7038|Europe/Madrid|dry
Manila|Philippines|14.5995|120.9842|Asia/Manila|palm
Mecca|Saudi Arabia|21.3891|39.8579|Asia/Riyadh|desert
McMurdo Station|Antarctica|-77.8460|166.6760|Antarctica/McMurdo|ice
Melbourne|Australia|-37.8136|144.9631|Australia/Melbourne|green
Mexico City|Mexico|19.4326|-99.1332|America/Mexico_City|dry
Montevideo|Uruguay|-34.9011|-56.1645|America/Montevideo|green
Montreal|Canada|45.5017|-73.5673|America/Toronto|fir
Moscow|Russia|55.7558|37.6173|Europe/Moscow|fir
Mumbai|India|19.0760|72.8777|Asia/Kolkata|palm
Nairobi|Kenya|-1.2921|36.8219|Africa/Nairobi|dry
New Delhi|India|28.6139|77.2090|Asia/Kolkata|dry
New York|United States|40.7128|-74.0060|America/New_York|green
Nuuk|Greenland|64.1814|-51.6941|America/Nuuk|ice
Oslo|Norway|59.9139|10.7522|Europe/Oslo|fir
Papeete|Tahiti|-17.5516|-149.5585|Pacific/Tahiti|palm
Paris|France|48.8566|2.3522|Europe/Paris|green
Perth|Australia|-31.9505|115.8605|Australia/Perth|dry
Port Moresby|Papua New Guinea|-9.4438|147.1803|Pacific/Port_Moresby|palm
Prague|Czechia|50.0755|14.4378|Europe/Prague|green
Punta Arenas|Chile|-53.1638|-70.9171|America/Punta_Arenas|green
Quito|Ecuador|-0.1807|-78.4678|America/Guayaquil|green
Reykjavik|Iceland|64.1466|-21.9426|Atlantic/Reykjavik|ice
Rio de Janeiro|Brazil|-22.9068|-43.1729|America/Sao_Paulo|palm
Rome|Italy|41.9028|12.4964|Europe/Rome|dry
San Francisco|United States|37.7749|-122.4194|America/Los_Angeles|dry
Santiago|Chile|-33.4489|-70.6693|America/Santiago|dry
S\u00e3o Paulo|Brazil|-23.5505|-46.6333|America/Sao_Paulo|palm
Seattle|United States|47.6062|-122.3321|America/Los_Angeles|fir
Seoul|South Korea|37.5665|126.9780|Asia/Seoul|green
Shanghai|China|31.2304|121.4737|Asia/Shanghai|green
Singapore|Singapore|1.3521|103.8198|Asia/Singapore|palm
St John's|Canada|47.5615|-52.7126|America/St_Johns|fir
Stanley|Falkland Islands|-51.6977|-57.8517|Atlantic/Stanley|green
Stockholm|Sweden|59.3293|18.0686|Europe/Stockholm|fir
Suva|Fiji|-18.1248|178.4501|Pacific/Fiji|palm
Sydney|Australia|-33.8688|151.2093|Australia/Sydney|green
Tashkent|Uzbekistan|41.2995|69.2401|Asia/Tashkent|dry
Tehran|Iran|35.6892|51.3890|Asia/Tehran|desert
Tokyo|Japan|35.6762|139.6503|Asia/Tokyo|green
Toronto|Canada|43.6532|-79.3832|America/Toronto|green
Troms\u00f8|Norway|69.6492|18.9553|Europe/Oslo|ice
Ulaanbaatar|Mongolia|47.8864|106.9057|Asia/Ulaanbaatar|dry
Ushuaia|Argentina|-54.8019|-68.3030|America/Argentina/Ushuaia|ice
Vancouver|Canada|49.2827|-123.1207|America/Vancouver|fir
Vienna|Austria|48.2082|16.3738|Europe/Vienna|green
Vladivostok|Russia|43.1155|131.8855|Asia/Vladivostok|fir
Warsaw|Poland|52.2297|21.0122|Europe/Warsaw|green
Windhoek|Namibia|-22.5609|17.0658|Africa/Windhoek|desert
Yakutsk|Russia|62.0355|129.6755|Asia/Yakutsk|fir
Yangon|Myanmar|16.8409|96.1735|Asia/Yangon|palm`;
  const PLACES = P.split('\n').map((l) => { const f = l.split('|'); return { name: f[0], country: f[1], lat: +f[2], lon: +f[3], zone: f[4], land: f[5] }; });
  root.PLACES = PLACES;
  if (typeof module !== 'undefined') module.exports = PLACES;
})(typeof window !== 'undefined' ? window : globalThis);
