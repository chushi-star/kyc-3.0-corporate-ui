/*
  企业 KYC 的规则数据,原样取自 demo9(Rulebook v11.1 / Appendix 1 / Vertical rulebook)。
  文案是英文原文,也是存进状态里的取值(规则按它比对,如 'Others');界面展示一律经 i18n 按代码 / 取值翻译,别直接渲染。
*/
export type Role = 'director' | 'ubo' | 'uec' | 'signatory' | 'legalrep';

export interface Industry { v: string; n: string; other?: number }
/** [L2 代码, 名称, [[L3 代码, 名称, 是否禁止行业]]];.99 为 Other,无 L3 */
export type IndustryL2 = [string, string, [string, string, number?][]];
/** 12-23:按 L2 行业码触发(l2 列出命中的码);q → QN */
export interface IndustryCheck { l2: string[]; t: string; q: string }
/** w = 理财投资性质(触发合格投资者认证);c = 加密资产性质(触发 DPT 风险认知评估) */
export interface Service { v: string; n: string; d: string; ic: string; w?: number; c?: number }
/** [字段 key, 题干, [[选项, 文案]], 正确答案(多选为数组)] */
export type RaqQuestion = [string, string, [string, string][], string | string[]];
/** [文件类型代码, 名称, 说明] */
export type InvDoc = [string, string, string];
export interface InvBasis { v: string; t: string; d: string; ttl?: string; note?: string; docs?: InvDoc[] }

// A1.5 禁止地区
// 居住地 / 纳税地取值（Country / Jurisdiction 清单，按原清单顺序）；12-14：加沙地带与约旦河西岸已合并为一条「Palestine（PS）」
export const RES_COUNTRIES: [string, string][] = [['AF', 'Afghanistan'], ['AL', 'Albania'], ['DZ', 'Algeria'], ['AS', 'American Somoa'], ['AD', 'Andorra'], ['AO', 'Angola'], ['AI', 'Anguilla'], ['AG', 'Antigua and Barbuda'], ['AR', 'Argentina'], ['AM', 'Armenia'], ['AW', 'Aruba'], ['AU', 'Australia'], ['AT', 'Austria'], ['AZ', 'Azerbaijan'], ['BS', 'Bahamas'], ['BH', 'Bahrain'], ['BD', 'Bangladesh'], ['BB', 'Barbados'], ['BY', 'Belarus'], ['BE', 'Belgium'], ['BZ', 'Belize'], ['BJ', 'Benin'], ['BM', 'Bermuda'], ['BT', 'Bhutan'], ['BO', 'Bolivia'], ['BA', 'Bosnia and Herzegovina'], ['BW', 'Botswana'], ['BR', 'Brazil'], ['VG', 'British Virgin Islands'], ['BN', 'Brunei Darussalam'], ['BG', 'Bulgaria'], ['BF', 'Burkina Faso'], ['BI', 'Burundi'], ['CV', 'Cabo Verde'], ['KH', 'Cambodia'], ['CM', 'Cameroon'], ['CA', 'Canada'], ['KY', 'Cayman Islands'], ['CF', 'Central African Republic'], ['TD', 'Chad'], ['CL', 'Chile'], ['CN', 'China'], ['CC', 'Cocos (Keeling) Islands'], ['CO', 'Colombia'], ['KM', 'Comoros'], ['CD', 'Congo, Democratic Republic'], ['CG', 'Congo, Republic'], ['CK', 'Cook Islands'], ['CR', 'Costa Rica'], ['CI', 'Côte d\'Ivoire'], ['HR', 'Croatia'], ['CU', 'Cuba'], ['CW', 'Curacao'], ['CY', 'Cyprus'], ['CZ', 'Czech Republic'], ['DK', 'Denmark'], ['DJ', 'Djibouti'], ['DM', 'Dominica'], ['DO', 'Dominican Republic'], ['EC', 'Ecuador'], ['EG', 'Egypt'], ['SV', 'El Salvador'], ['GQ', 'Equatorial Guinea'], ['ER', 'Eritrea'], ['EE', 'Estonia'], ['SZ', 'Eswatini'], ['ET', 'Ethiopia'], ['FK', 'Falkland Islands'], ['FO', 'Faroe Islands'], ['FJ', 'Fiji'], ['FI', 'Finland'], ['FR', 'France'], ['GF', 'French Guiana'], ['PF', 'French Polynesia'], ['GA', 'Gabon'], ['GM', 'Gambia'], ['GE', 'Georgia'], ['DE', 'Germany'], ['GH', 'Ghana'], ['GI', 'Gibraltar'], ['GR', 'Greece'], ['GL', 'Greenland'], ['GD', 'Grenada'], ['GP', 'Guadeloupe'], ['GU', 'Guam'], ['GT', 'Guatemala'], ['GG', 'Guernsey'], ['GN', 'Guinea'], ['GW', 'Guinea-Bissau'], ['GY', 'Guyana'], ['HT', 'Haiti'], ['HN', 'Honduras'], ['HK', 'Hong Kong'], ['HU', 'Hungary'], ['IS', 'Iceland'], ['IN', 'India'], ['ID', 'Indonesia'], ['IR', 'Islamic Republic of Iran'], ['IQ', 'Iraq'], ['IE', 'Ireland'], ['IL', 'Israel'], ['IT', 'Italy'], ['JM', 'Jamaica'], ['JP', 'Japan'], ['JE', 'Jersey'], ['JO', 'Jordan'], ['KZ', 'Kazakhstan'], ['KE', 'Kenya'], ['KI', 'Kiribati'], ['KP', 'Democratic People\'s Republic of Korea'], ['KR', 'Korea, South'], ['XK', 'Kosovo'], ['KW', 'Kuwait'], ['KG', 'Kyrgyzstan'], ['LA', 'Lao PDR'], ['LV', 'Latvia'], ['LB', 'Lebanon'], ['LS', 'Lesotho'], ['LR', 'Liberia'], ['LY', 'Libya'], ['LI', 'Liechtenstein'], ['LT', 'Lithuania'], ['LU', 'Luxembourg'], ['MO', 'Macau'], ['MG', 'Madagascar'], ['MW', 'Malawi'], ['MY', 'Malaysia'], ['MV', 'Maldives'], ['ML', 'Mali'], ['MT', 'Malta'], ['MH', 'Marshall Islands'], ['MQ', 'Martinique'], ['MR', 'Mauritania'], ['MU', 'Mauritius'], ['YT', 'Mayotte'], ['MX', 'Mexico'], ['FM', 'Micronesia'], ['MD', 'Moldova'], ['MC', 'Monaco'], ['MN', 'Mongolia'], ['ME', 'Montenegro'], ['MA', 'Morocco'], ['MZ', 'Mozambique'], ['MM', 'Myanmar'], ['NA', 'Namibia'], ['NR', 'Nauru'], ['NP', 'Nepal'], ['NL', 'Netherlands'], ['NC', 'New Caledonia'], ['NZ', 'New Zealand'], ['NI', 'Nicaragua'], ['NE', 'Niger'], ['NG', 'Nigeria'], ['NU', 'Niue'], ['MK', 'North Macedonia'], ['MP', 'Northern Mariana Islands'], ['NO', 'Norway'], ['OM', 'Oman'], ['PK', 'Pakistan'], ['PW', 'Palau'], ['PS', 'Palestine'], ['PA', 'Panama'], ['PG', 'Papua New Guinea'], ['PY', 'Paraguay'], ['PE', 'Peru'], ['PH', 'Philippines'], ['PN', 'Pitcairn Island'], ['PL', 'Poland'], ['PT', 'Portugal'], ['PR', 'Puerto Rico'], ['QA', 'Qatar'], ['RE', 'Reunion'], ['RO', 'Romania'], ['RU', 'Russia'], ['RW', 'Rwanda'], ['KN', 'Saint Kitts and Nevis'], ['LC', 'Saint Lucia'], ['VC', 'Saint Vincent & Grenadines'], ['WS', 'Samoa'], ['SM', 'San Marino'], ['ST', 'São Tomé and Príncipe'], ['SA', 'Saudi Arabia'], ['SN', 'Senegal'], ['RS', 'Serbia'], ['SC', 'Seychelles'], ['SL', 'Sierra Leone'], ['SG', 'Singapore'], ['SX', 'Sint Maarten'], ['SK', 'Slovakia'], ['SI', 'Slovenia'], ['SB', 'Solomon Islands'], ['SO', 'Somalia'], ['ZA', 'South Africa'], ['SS', 'South Sudan'], ['ES', 'Spain'], ['LK', 'Sri Lanka'], ['SD', 'Sudan'], ['SR', 'Suriname'], ['SE', 'Sweden'], ['CH', 'Switzerland'], ['SY', 'Syria'], ['TW', 'Taiwan / Chinese Taipei'], ['TJ', 'Tajikistan'], ['TZ', 'Tanzania'], ['TH', 'Thailand'], ['TL', 'Timor-Leste'], ['TG', 'Togo'], ['TO', 'Tonga'], ['TT', 'Trinidad and Tobago'], ['TN', 'Tunisia'], ['TR', 'Türkiye'], ['TM', 'Turkmenistan'], ['TV', 'Tuvalu'], ['UG', 'Uganda'], ['UA', 'Ukraine'], ['AE', 'United Arab Emirates'], ['GB', 'United Kingdom'], ['US', 'United States'], ['VI', 'United States Virgin Islands'], ['UY', 'Uruguay'], ['UZ', 'Uzbekistan'], ['VU', 'Vanuatu'], ['VA', 'Vatican City'], ['VE', 'Venezuela'], ['VN', 'Vietnam'], ['WF', 'Wallis and Futuna'], ['EH', 'Western Sahara'], ['YE', 'Yemen'], ['ZM', 'Zambia'], ['ZW', 'Zimbabwe']];

/* A1.5 新版：15 条制裁名单 = 13 个国家码 + 克里米亚、顿涅茨克 / 卢甘斯克两个地区(地区不是国家码,交名称筛查)。
   伊拉克、巴勒斯坦、叙利亚、缅甸、阿富汗改为高风险,不再拦。 */
export const PROHIBITED: string[] = ['KP', 'IR', 'CU', 'RU', 'BY', 'CF', 'CD', 'LY', 'HT', 'SO', 'SS', 'SD', 'YE'];

/* A1.5 #4 · 非上市企业的 UBO / UEC 国籍判定：与上面的禁止辖区是同一张名单（15 条）。
   名单里的 Crimea / Donetsk / Luhansk 是地区不是国家，国籍字段表示不了，按 BR-11 交名称筛查。 */
export const OFAC_UBO: string[] = [...PROHIBITED];

// A1.5 China Digital Asset Restriction
export const RESTRICT: Record<string, string[]> = { CN: ['dpt', 'twealth'] };

// A1.2 公开公司注册处
/* A1.2 Countries with Public Corporate Registries —— 30 条，逐条对齐附录原文。
   「United States – Public Companies」不收录：它只适用于上市公司，而上市走的是 A1.3 交易所披露取数，
   不走本表的注册证书核验；放进来会让美国非上市公司误以为可以登记库核验。见 PRD 2.1 与待决清单 C-13。 */
export const REGISTRY: Record<string, string> = { SG: 'ACRA Bizfile', HK: 'Companies Registry', GB: 'Companies House', CN: 'National Enterprise Credit Information Publicity System', MY: 'Companies Commission of Malaysia (SSM)', NZ: 'Companies Register', NG: 'Corporate Affairs Commission (CAC)', AU: 'ASIC + Australian Business Register', DK: 'CVR / Virk', CY: 'Registrar of Companies', EE: 'e-Business Register', DE: 'Handelsregister', IE: 'Companies Registration Office (CRO)', IT: 'Registro Imprese', LV: 'Enterprise Register', LU: 'Luxembourg Business Registers (LBR)', MT: 'Malta Business Registry (MBR)', PT: 'Commercial Registry / IRN', BR: 'Receita Federal / CNPJ', BH: 'Sijilat', IL: 'Israeli Corporations Authority', CA: 'Corporations Canada', ID: 'AHU', PH: 'Securities and Exchange Commission (SEC)', TH: 'Department of Business Development (DBD)', AT: 'Firmenbuch', CZ: 'Commercial Register', NO: 'Brønnøysundregistrene', IN: 'Ministry of Corporate Affairs (MCA)' };

// 公司类型(公司信息页的下拉;选 Other 要填 Please specify)
export const CO_TYPES: string[] = ['Sole Proprietor', 'Limited Company', 'Partnership', 'Other'];

// A1.3 认可交易所
export const EXCH: [string, string][] = [['SGX', 'Singapore Exchange (SGX)'], ['NYSE', 'New York Stock Exchange (NYSE)'], ['NASDAQ', 'NASDAQ'], ['LSE', 'London Stock Exchange (LSE)'], ['HKEX', 'Hong Kong Stock Exchange (HKEX)'], ['ASX', 'Australian Securities Exchange (ASX)'], ['EURONEXT', 'Euronext'], ['DB', 'Deutsche Börse'], ['SIX', 'SIX Swiss Exchange']];

// 行业 L1（Vertical Specific CDD Rulebook 第 11 版）：21 项。V20 = 控股公司与企业载体，V99 = Other industry（需填 Please specify）
export const INDUSTRIES: Industry[] = [
  { v: 'V01', n: 'E-Commerce/Online Marketplace' },
  { v: 'V02', n: 'Industrial Manufacturing, Wholesale and Trade' },
  { v: 'V03', n: 'Livestreaming/Short Play/Gaming' },
  { v: 'V04', n: 'Travel and Hospitality' },
  { v: 'V05', n: 'Logistics' },
  { v: 'V06', n: 'Financial and Investment Services' },
  { v: 'V07', n: 'Digital and IT Services' },
  { v: 'V08', n: 'Professional, Education and Employment Services' },
  { v: 'V09', n: 'Artificial Intelligence' },
  { v: 'V10', n: 'Digital Assets and Web3' },
  { v: 'V11', n: 'Robotics' },
  { v: 'V12', n: 'New Energy and Electric Mobility' },
  { v: 'V13', n: 'Commodity Trading' },
  { v: 'V14', n: 'Healthcare and Medical Products' },
  { v: 'V15', n: 'Real Estate and Construction' },
  { v: 'V16', n: 'Food, Personal and Repair Services' },
  { v: 'V17', n: 'Agriculture and Resource Extraction' },
  { v: 'V18', n: 'Utilities, Conventional Energy and Environment' },
  { v: 'V19', n: 'Community, Membership and Public Services' },
  { v: 'V20', n: 'Holding Companies and Corporate Vehicles' },
  { v: 'V99', n: 'Other industry', other: 1 },
];

// 行业 L2（Vertical Specific CDD Rulebook 第 11 版）：108 项，[L2 代码, 名称, []]。只收集到二级，第三个元素保留为空数组（不再维护 L3）；.99 为 Other：填写业务描述
export const IND_TREE: Record<string, IndustryL2[]> = {
  V01: [['V01.01', 'Fashion and Personal Goods', []], ['V01.02', 'Home and Living', []], ['V01.03', 'Electronics and Computing', []], ['V01.04', 'Food and Everyday Goods', []], ['V01.05', 'Recreation and Specialist Retail', []], ['V01.06', 'Marketplace Operators', []], ['V01.07', 'Second-hand and Refurbished Goods', []], ['V01.08', 'Other Digital Products and Downloads', []], ['V01.09', 'Health and Wellness Products', []], ['V01.10', 'eCommerce Seller Services', []], ['V01.11', 'Vehicles, Parts and Personal Mobility Retail', []], ['V01.12', 'Tools, Hardware and Mechanical Parts Retail', []], ['V01.13', 'C2C Second-hand Marketplaces', []], ['V01.99', 'Other retail and consumer goods activities', []]],
  V02: [['V02.01', 'Industrial Equipment and Computing Hardware', []], ['V02.02', 'Conventional Vehicles and Transport Equipment', []], ['V02.03', 'Industrial Materials and Products', []], ['V02.04', 'Diversified Trade and Sourcing', []], ['V02.05', 'Consumer Goods Manufacturing and Wholesale', []], ['V02.99', 'Other industrial manufacturing and trade activities', []]],
  V03: [['V03.01', 'Non-gambling Games and Gaming Services', []], ['V03.02', 'Livestreaming', []], ['V03.03', 'Short Drama', []], ['V03.04', 'Other Content and Creator Services', []], ['V03.05', 'Events, Recreation and Other Entertainment', []], ['V03.06', 'Game Top-up, Virtual Goods and Account Trading', []], ['V03.07', 'Social Chat, Voice Rooms and Online Dating', []], ['V03.99', 'Other entertainment and media activities', []]],
  V04: [['V04.01', 'Travel Agencies and Distribution', []], ['V04.02', 'Accommodation', []], ['V04.03', 'Vehicle Rental', []], ['V04.04', 'Passenger Transport', []], ['V04.99', 'Other travel and hospitality activities', []]],
  V05: [['V05.01', 'Carriers and Delivery', []], ['V05.02', 'Agencies and Forwarding', []], ['V05.03', 'Logistics Platforms', []], ['V05.04', 'Storage and Fulfilment', []], ['V05.99', 'Other logistics activities', []]],
  V06: [['V06.01', 'Banks and Deposit-taking Institutions', []], ['V06.02', 'Payment, FX and Remittance Services', []], ['V06.03', 'Brokers and Investment Platforms', []], ['V06.04', 'Funds, PE/VC and Asset Management', []], ['V06.05', 'Insurance Services', []], ['V06.06', 'Lending, Credit and Pawnbroking', []], ['V06.07', 'Proprietary Financial Investment and Family Offices', []], ['V06.99', 'Other financial and investment activities', []]],
  V07: [['V07.01', 'Software, SaaS and IT Services', []], ['V07.02', 'Cloud and Data Centres', []], ['V07.03', 'Data and Information Services', []], ['V07.04', 'Telecommunications', []], ['V07.99', 'Other digital and IT activities', []]],
  V08: [['V08.01', 'Education', []], ['V08.02', 'Employment and Payroll', []], ['V08.03', 'Advertising and Sales Services', []], ['V08.04', 'Professional and Corporate Services', []], ['V08.05', 'Business Support', []], ['V08.99', 'Other professional education and employment activities', []]],
  V09: [['V09.01', 'AI Applications', []], ['V09.02', 'Foundation Models and LLMs', []], ['V09.03', 'AI Infrastructure', []], ['V09.04', 'AI Data', []], ['V09.99', 'Other AI activities', []]],
  V10: [['V10.01', 'Exchanges and Trading Services', []], ['V10.02', 'Token Issuance and Tokenisation Services', []], ['V10.03', 'Digital Asset Custody Services', []], ['V10.04', 'Proprietary Digital-Asset Investment', []], ['V10.05', 'Mining and Validation', []], ['V10.06', 'Blockchain and Web3 Technology', []], ['V10.99', 'Other digital asset and Web3 activities', []]],
  V11: [['V11.01', 'Software', []], ['V11.02', 'Hardware', []], ['V11.03', 'Data', []], ['V11.99', 'Other robotics activities', []]],
  V12: [['V12.01', 'Solar', []], ['V12.02', 'Batteries and Energy Storage', []], ['V12.03', 'Hydrogen', []], ['V12.04', 'EV and Autonomous Mobility', []], ['V12.05', 'Other New Energy Systems and Renewable Power Trading', []], ['V12.99', 'Other new energy and electric mobility activities', []]],
  V13: [['V13.01', 'Precious Metals and Gemstones', []], ['V13.02', 'Art, Antiques and Collectibles', []], ['V13.03', 'Physical Commodity Trading', []], ['V13.99', 'Other commodity and precious goods activities', []]],
  V14: [['V14.01', 'Clinical Care and Medical Aesthetics', []], ['V14.02', 'Medical Equipment and Consumables', []], ['V14.03', 'Pharmaceuticals', []], ['V14.99', 'Other healthcare and medical activities', []]],
  V15: [['V15.01', 'Property Development and Investment Property', []], ['V15.02', 'Property Intermediation and Management', []], ['V15.03', 'Construction and Building Services', []], ['V15.99', 'Other real estate and construction activities', []]],
  V16: [['V16.01', 'Food Services', []], ['V16.02', 'Personal Services', []], ['V16.03', 'Repair and Maintenance', []], ['V16.99', 'Other food personal and repair services', []]],
  V17: [['V17.01', 'Agriculture, Forestry and Fishing', []], ['V17.02', 'Mining and Quarrying', []], ['V17.99', 'Other agriculture and extraction activities', []]],
  V18: [['V18.01', 'Utilities and Conventional Energy', []], ['V18.02', 'Environmental Services', []], ['V18.99', 'Other utility energy and environmental activities', []]],
  V19: [['V19.01', 'Charitable and Non-profit Organisations', []], ['V19.02', 'Membership and Community Organisations', []], ['V19.03', 'Fundraising Services and Platforms', []], ['V19.04', 'Public Administration', []], ['V19.99', 'Other community and public service activities', []]],
  V20: [['V20.01', 'Non-financial Holding Companies', []], ['V20.99', 'Other holding company and corporate vehicle activities', []]],
};

// A3.2 Additional onboarding checklist(12-23):命中下列 L2 码时，开户清单增加一项行业问卷(q → QN);没命中的没有这一项
export const IND_CK: IndustryCheck[] = [
  { q: 'dig', t: 'E-Commerce, Livestreaming, Gaming and Digital Services', l2: ['V01.01', 'V01.02', 'V01.03', 'V01.04', 'V01.05', 'V01.06', 'V01.07', 'V01.08', 'V01.09', 'V01.10', 'V01.11', 'V01.12', 'V01.13', 'V01.99', 'V03.01', 'V03.02', 'V03.03', 'V03.04', 'V03.05', 'V03.06', 'V03.07', 'V03.99', 'V07.01', 'V07.02', 'V07.03', 'V07.04', 'V07.99'] },
  { q: 'rob', t: 'Robotics', l2: ['V11.01', 'V11.02', 'V11.03', 'V11.99'] },
  { q: 'com', t: 'Commodity Trading', l2: ['V13.01', 'V13.02', 'V13.03', 'V13.99'] },
  { q: 'fi', t: 'Financial Institution & Payment Service Providers', l2: ['V06.01', 'V06.02', 'V06.03', 'V06.04', 'V06.05', 'V06.06', 'V06.07'] },
  { q: 'mine', t: 'Cryptocurrency Mining', l2: ['V10.05'] },
  { q: 'dax', t: 'Digital Assets', l2: ['V10.01', 'V10.02', 'V10.03', 'V10.04', 'V10.06', 'V10.99'] },
];

// A3 产品与服务
export const BASE: Service = { v: 'fiat', n: 'Pay & Get Paid in Fiat', d: 'USD, SGD, EUR and others', ic: 'bank' };

export const SERVICES: Service[] = [
  { v: 'fwealth', n: 'Earn & Invest with Fiat', d: 'Interest and wealth products', ic: 'layers', w: 1 },
  { v: 'dpt', n: 'Pay & Get Paid in Crypto', d: 'USDT, USDC, BTC and others', ic: 'wallet', c: 1 },
  { v: 'twealth', n: 'Earn & Invest with Crypto', d: 'Yield and crypto wealth products', ic: 'coins', w: 1, c: 1 },
];

// A3.2 DPT 风险认知评估：题目 / 选项 / 正确答案取自 Rulebook 附件《DPT RISK AWARENESS ASSESSMENT》，共 7 题，至少答对 6 题
// 附件首行的 Full Legal Name / ID Number 不在此处再问一次 —— 开户流程前面已经采集并核验过
export const RAQ: RaqQuestion[] = [
  ['raq1', 'Who is responsible for losses when you lose money trading crypto?', [['a', 'I am fully responsible for any losses'], ['b', 'The Monetary Authority of Singapore (MAS) will be responsible'], ['c', 'The service provider will be responsible']], 'a'],
  ['raq2', 'Which statement best describes how crypto prices behave?', [['a', 'Prices can change quickly and unpredictably'], ['b', 'Prices are usually stable like bank deposits'], ['c', 'Prices are controlled by the government']], 'a'],
  ['raq3', 'Which of the following statement is true?', [['a', 'Crypto platforms will never suffer from outages or be hacked'], ['b', 'Crypto holdings can always be recovered if they were stolen'], ['c', 'Fraud, operational or technological outages may result in the loss of your crypto holdings']], 'c'],
  ['raq4', 'Are crypto investments protected under any government deposit insurance or compensation scheme in Singapore?', [['a', 'No, DPTs are not covered by such schemes'], ['b', 'Only large investments are protected'], ['c', 'Yes, all DPTs are protected']], 'a'],
  ['raq5', 'Which of the following statements is accurate when you transfer your crypto to a third party?', [['a', 'The third party may not be subject to safeguarding requirements and losses may be incurred'], ['b', 'There is no risk when transferring to a third party'], ['c', 'The platform will do a refund if any losses are incurred']], 'a'],
  ['raq6', 'Which statement best describes a possible conflict of interest when a platform lists tokens on its platform?', [['a', 'The platform may benefit financially from listing certain tokens, which could influence its listing decisions'], ['b', 'Platform guarantees all tokens\' performance'], ['c', 'All tokens are approved by the government and are risk-free']], 'a'],
  ['raq7', 'Please select ALL statements that are true:', [['a', 'MAS regulates DPT service providers but does not protect customers from losses'], ['b', 'Crypto transactions are generally irreversible once completed'], ['c', 'You may not be able to sell your crypto when you want to']], ['a', 'b', 'c']],
];

export const RAQ_PASS = 6;

export const PURPOSE_CORP: string[] = ['Internal / treasury and financial management', 'Group / Intercompany treasury and financial management', 'Business expenses and payments (Salary, legal payments)', 'Investment / asset accumulation', 'Payments / receiving funds from shareholders', 'Dealing with customers\' fund', 'Others'];

export const AMT: string[] = ['1 - 100,000', '100,001 - 500,000', '500,001 - 1,000,000', '1,000,001 - 5,000,000', '5,000,001 - 10,000,000', '10,000,001 and above'];

export const FREQ: string[] = ['1 to 10', '11 to 20', 'More than 20'];

export const SOF_CORP: string[] = ['Business activity (e.g. provision of financial services)', 'Intercompany transfers', 'Shareholder(s)\' or investor(s)\' funds', 'Investment or trading', 'Sale of assets (non-current)', 'Business loan'];

export const PARTNER: { v: string; t: string; d: string }[] = [{ v: 'ref', t: 'Referral only', d: '' }, { v: 'proxy_it', t: 'Partner (proxy customer with internal transfer)', d: 'Serve your clients through your account with internal transfers' }, { v: 'proxy', t: 'Partner (proxy customer)', d: 'Serve your clients through your account' }]; // 税务居民最多 10 组

/* ---- Accredited Investor qualification: criteria, evidence and declaration taken from
   the MCE Accredited Investor Opt-In form (bff iq-forms individual-en / corporate-en) ---- */
export const AI_DECL: string[] = [
  '1. I/We hereby declare that I am/we are an accredited investor as defined in Section 4A of the Securities and Futures Act 2001 of Singapore (“SFA”);',
  '2. I/We hereby confirm and acknowledge that the supporting documents provided to Alpha Ladder Finance to carry out the necessary verification, are net of any outstanding liabilities, or other financial obligations, and they accurately reflect my/our true financial position as of the date of submission. (Please refer to page 5 for list of supporting documents accepted);',
  '3. I/We further confirm that based on the supporting documents provided, I/we have met the required financial thresholds to qualify as an accredited investor as defined in Section 4A of the SFA;',
  '4. I/We understand that this declaration is valid for one (1) calendar year, and I/we undertake to provide Alpha Ladder Finance with a new declaration on a yearly basis, or as and when required by Alpha Ladder Finance and/or the relevant authorities;',
  '5. I/We declare that the information provided is true to the best of my/our knowledge after having done reasonable due diligence to verify same. I/We acknowledge and agree that in the event of any materially false or incorrect declaration, Alpha Ladder Finance may, without prejudice to its rights generally (including for damages), terminate/revoke the transaction(s) for which the correctness of my/our declaration and representation and warranty is a pre-condition. I/We will notify Alpha Ladder Finance immediately should there be any changes in my/our circumstances which would result in a change of investor status;',
  '6. Without prejudice to the above, I/We also acknowledge and agree as follows:',
  'a. As the net asset test for determining whether I am/we are an accredited investor depends on full knowledge of my/our financial conditions (and in particular my/our liabilities), only I am/we are in a position to properly determine whether I am/we are not such an accredited investor. Therefore, in giving any and every order, I/we represent, warrant and undertake in favour of Alpha Ladder Finance with full intent that Alpha Ladder Finance rely on its correctness as a material condition in agreeing to accepting my/our order that I am/we are such an accredited investor.',
  'b. I/we further represent, warrant and undertake in favour of Alpha Ladder Finance with full intent that Alpha Ladder Finance relies on its correctness as a material condition in agreeing to any continued dealings with me/us with respect each dealing I am/we are an accredited investor as defined above and will forthwith on ceasing to satisfy the conditions for being such an accredited investor forthwith notify Alpha Ladder Finance and to cease any further dealings with Alpha Ladder Finance; and',
  'c. I/we also acknowledge and confirm that should it be discovered after the event that my/our representation warranty and undertaking concluded with or through Alpha Ladder Finance was wrong that the transactions shall be voidable at the option of Alpha Ladder Finance but without prejudice to their right to cover for damages for my/our misrepresentation, breach of warranty and undertaking.',
  '7. I/We undertake in any event to indemnify Alpha Ladder Finance against, and/or to hold Alpha Ladder Finance harmless from, any and all losses, damages, liabilities, costs, charges, fees, fines, penalties and/or expenses of whatever nature, howsoever, directly or indirectly, arising from, or in reliance of, my/our declaration herein;',
  '8. OPT-IN CONFIRMATION',
  'a. I/We refer to the opt-in process for “accredited investors”, as defined under the Securities and Futures Act 2001 of Singapore (the “SFA”);',
  'b. I/We understand that I/we have declared to you, on the basis of the information or supporting documents (set out in Schedule1) that have been provided to you or the financial assets that will be transferred to you when my/our account is opened, to be a person mentioned in section 4A(1)(a)(i), (ii), (iii) or (iv) of the SFA (as set out in Schedule 2 to the Letter), and am/are hence eligible to opt into the “accredited investor” status;',
  'c. I/We confirm that I/we know and understand the consequences of consenting to being treated by you as an accredited investor for the purposes of all of the consent provisions, as described in Schedule 3 to the Letter;',
  'd. I/We hereby consent to being treated by you as an accredited investor for the purposes of all of the consent provisions;',
  'e. I/We understand that my/our consent as set out above would apply to all my/our account(s) opened with you, my/our transaction(s) booked with you, and the relevant services and products offered by or through you to me/us where I/we act as principal solely for my/our own account;',
  'f. I/We further understand that I/we may at any time withdraw my/our consent to be treated as an accredited investor for the purposes of all of the consent provisions, upon which you must not (after 30 calendar days) treat me/us as an accredited investor for the purposes of all of the consent provisions. I/We understand that I/we can withdraw my/our consent by notifying Client Services in writing. I/We understand that you will notify me/us once my/our withdrawal has been processed by you and my/our investor status has been updated in your records, upon which you will not treat me/us as an accredited investor for the purposes of any of the consent provisions. I/We acknowledge and agree that until such time, I/we would still be treated as an accredited investor by you for the purposes of all of the consent provisions;',
  'g. I/We have read and understood the relevant terms, conditions and risks associated with investments. I/We confirm that I am capable and willing to assume the risks associated with investments and Alpha Ladder Finance does not accept any liability whatsoever for any investment decision that I make;',
  '9. Consent to Disclosure',
  'I/We consent to you disclosing the fact that I/we have consented to be treated as an accredited investor, as specified above, to any person that relies on my/our “accredited investor” status to be qualified as an accredited investor;',
  '10. Important Information and Warning on Unlisted Specified Investment Products',
  'a. Unlisted equity linked notes and unlisted structured notes (generally, the “Relevant SIPs”) are not suitable for clients who do not have an aggressive risk appetite and do not have sufficient disposable assets to place into such investments, even though they may have the knowledge or experience in the products. Such products carry high risks and investors may lose full investment capital or more;',
  'b. Please be reminded that Alpha Ladder Finance provides you only with execution-only dealing services, and not investment advisory services. However, you may, from time to time, receive financial product or service-related communication and literature (“Materials”) from Alpha Ladder Finance (and/or its representatives) unless you have specifically instructed us that you do not wish to receive certain Materials;',
  'c. Each of the Materials (whether or not they state any opinion) are for general information and/or product/service advertisement and/or marketing purposes only. No advice or recommendation is intended. No Materials can or should reasonably be taken as advice or recommendation of any sort or in any form;',
  'd. Being general information and/or product/service advertisement and/or for marketing purposes, no Material should be assumed or relied on as being accurate, complete, current or objective in its content or the information that such Material provides;',
  'e. No Materials should in any event be taken as a solicitation to trade or invest or secure through, with or from Alpha Ladder Finance any financial product or service. The Materials are at best indications of financial products or services available from or through Alpha Ladder Finance;',
  '11. Confirmation',
  'a. I/We confirm that I/we have read and understood the Important Information and Warning provided to me/us above. I/we also specifically confirm that I/we am interested in dealing in Relevant SIPs and wish to receive Materials from Alpha Ladder Finance so that I/we can be provided with information on Relevant SIPs available to be purchased or dealt in, through and/or with Alpha Ladder Finance.',
  'b. I/We further confirm that if I/we decide to, and give instructions to, deal in Relevant SIPs, each decision is my/our own decision as to the suitability of the specific Relevant SIP for me/us to deal in.',
];

export const AI_ACK = 'I confirm that I have read and understood the <a>Accredited Investor Opt-In Form</a>, and confirm that the information and supporting documents provided are true, accurate and complete.';

/* 不申请也能走下去（11.11 评审 #4）：服务照常开通，只是可买的产品限于面向普通投资者的那部分 */
export const AI_NONE: InvBasis = { v: 'none', t: 'I\u2019m not applying for now', d: 'Your services still open. You\u2019ll see the products available to retail investors, and can apply any time later.' };

export const AI_COR: InvBasis[] = [
  { v: 'na', t: 'Net assets over S$10 million', d: '', ttl: 'Supporting document', note: '', docs: [['AUDITED_FS', 'Most recent audited financial statements', ''], ['CERT_BS', 'Company-certified balance sheet', 'For a company that does not prepare audited accounts. The company must certify that the balance sheet gives a true and fair view of its financial position as at the balance sheet date, and that date must be within the last 12 months. Cryptocurrency assets on it are discounted by 50%, up to a maximum value of S$200,000 (or the equivalent in another currency).']] },
  { v: 'own', t: 'Every shareholder is an accredited investor', d: '', ttl: 'Supporting documents', note: 'One or more files for each shareholder, showing they qualify on the same criteria as an individual accredited investor.', docs: [['OTHER', 'Supporting document', '']] },
  { v: 'ptr', t: 'Every partner is an accredited investor', d: '', ttl: 'Supporting documents', note: 'One or more files for each partner, showing they qualify on the same criteria as an individual accredited investor.', docs: [['OTHER', 'Supporting document', '']] },
];

// 从所有权文件提取 UBO（demo 示例数据）；已有 UBO 或已声明无 UBO（改报 UEC）时不提取
export const MOCK_UBO: Record<string, [string, number][]> = { SG: [['Daniel Tan Wei Ming', 60], ['Grace Lim Hui Ling', 40]], HK: [['Chan Tai Man', 70], ['Wong Mei Yee', 30]], x: [['Alex Morgan', 100]] };
/* 董事名册上读到的（12-14）：取到什么带什么 —— [姓名, 国籍]，出生日期与居住国留给客户补 */
export const MOCK_DIR: Record<string, [string, string][]> = { SG: [['Daniel Tan Wei Ming', 'SG'], ['Ken Ho Wai Leong', 'SG']], HK: [['Chan Tai Man', 'HK'], ['Lee Ka Wing', 'HK']], CN: [['Zhang Wei', 'CN'], ['Liu Yang', 'CN']], x: [['Alex Morgan', 'GB']] };

// IRS 官方空白表格：用户自己去 irs.gov 下载、签字，再传回来
export const IRS: Record<string, [string, string, string]> = { w9: ['Form W-9', 'https://www.irs.gov/pub/irs-pdf/fw9.pdf', 'the IRS form that confirms your US taxpayer details'], w8: ['Form W-8BEN', 'https://www.irs.gov/pub/irs-pdf/fw8ben.pdf', 'the IRS form that certifies you are not a US taxpayer'], w8e: ['Form W-8BEN-E', 'https://www.irs.gov/pub/irs-pdf/fw8bene.pdf', 'the IRS form that certifies the company is not a US taxpayer'] };

export const MOCK_ADDR: Record<string, Record<string, string>> = { SG: { city: 'Singapore', addr1: 'Blk 123 Orchard Road', addr2: '#08-01', addr3: '238858' }, HK: { city: 'Hong Kong', addr1: 'Flat 12B, 88 Robinson Road', addr2: 'Mid-Levels', addr3: '' } };

/* Corppass / Myinfo Business 的 entity-information 里本就带主营活动（SSIC 代码 + 描述）。
   上传注册证书走 OCR 的那条路没有这个字段，所以只有 Corppass 路径会拿到。 */
export const CP_SSIC: Record<string, [string, string]> = { SG: ['64202', 'Investment holding companies'] };

export const LV_HOST: Record<string, string> = { shufti: 'verify.shuftipro.com', jumio: 'id.jumio.com' };

// 厂商页面上会显示的失败原因（示意）。本端不解析、不映射、不复述 —— 列在这里只为把厂商页面画出来。
export const LV_REASON: string[] = ['Your face was not clearly visible. Move somewhere brighter and try again.', 'We could not match the video to the photo on your document.', 'The recording stopped before it finished.'];

// 证件质检（在拍摄 / 上传页内提示）：面是否正确 / 四角完整 / 清晰 / 无反光；不通过则在本页提示原因并重拍
// 本 demo 恒为网页端,只留网页端那句
export const QC_MSG: Record<string, (side: string) => [string, string]> = {
  side: s => [`This doesn't look like the ${s}`, `Please upload the ${s}.`],
  cut: () => ['Part of the document is cut off', 'Make sure all four corners are visible.'],
  blur: () => ['The image is blurry', 'Upload a sharper scan or photo.'],
  glare: () => ['There is glare on the document', 'Use a scan, or take the photo away from direct light.'],
};
