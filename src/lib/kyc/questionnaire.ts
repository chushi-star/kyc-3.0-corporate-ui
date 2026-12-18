/*
  行业问卷(A3.2 Additional onboarding checklist),题库原样取自 demo9。
  题目:id | q 题干 | t 类型 | o 选项 | x 追问(when = 触发值 / 数组 / 函数,'any' 常显)| up 佐证材料 | opt 选填
       | if 依赖同板块其他题 | excl 互斥选项 | max 最多选几项
  t:yna(Yes/No/N/A) yn multi single freq text ta num pct years date countries fields(o=[[label,类型,后缀]])
    mix(两项合计 100%) up(上传) upby(按 dep 题所选项逐项上传) info
  字段 key 由 `qk(问卷, 路径)` 拼出,如 `q_fi_s0_type`,与其他字段一起平铺在 `f` 上。
*/
import type { Fields, KycState } from './types';

export type QType = 'yna' | 'yn' | 'multi' | 'single' | 'freq' | 'text' | 'ta' | 'num' | 'pct' | 'years' | 'date' | 'countries' | 'fields' | 'mix' | 'up' | 'upby' | 'info';
export type When = string | string[] | ((v: unknown) => boolean);

export interface Question {
  id: string;
  q: string;
  t?: QType;
  o?: any[];
  x?: Question[];
  when?: When;
  up?: string;
  sub?: string;
  ph?: string;
  opt?: number;
  if?: [string, string];
  excl?: string;
  max?: number;
  /** upby:按哪一题的选项逐项上传 */
  dep?: string;
  /** upby:[选项, 要传的文件…] */
  m?: string[][];
  /** upby:依赖题没选时的提示 */
  none?: string;
}
export interface QSection { t: string; v?: string; qs: Question[] }
export interface QDoc { id: string; t: string; items: string[] }
export interface Questionnaire {
  t: string;
  src: string;
  /** 编号风格:sq = 板块.题号,q = 连续题号 */
  num: string;
  intro?: string;
  /** 先选适用板块(Web3) */
  pick?: { id: string; q: string; o: [string, string][] };
  sec: QSection[];
  /** 按已答内容收窄板块(FI 自用只需部分板块) */
  scope?: (f: Fields) => number[] | null;
  docs?: QDoc[];
}

export const YNA: [string, string][] = [['yes', 'Yes'], ['no', 'No'], ['na', 'N/A']];
export const YN: [string, string][] = [['yes', 'Yes'], ['no', 'No']];
const Q_FREQ: string[] = ['Monthly', 'Quarterly', 'Semi-annually', 'Annually', 'As needed'];
const Q_SCR_FREQ: string[] = ['Real-time', 'Daily', 'Weekly', 'Monthly', 'Upon trigger events'];
const QJUR: string[] = ['North Korea (DPRK)', 'Iran', 'Russia', 'Belarus', 'China', 'Cuba', 'Syria', 'None of the above'];
const QX = (l: string, when = 'yes', o: Partial<Question> = {}): Question => ({ id: `x${when}`, q: l, t: 'text', when, ...o });
// 受制裁地区题：None of the above 互斥；勾了任一地区则追问业务情况
const QJ = (id: string, q: string): Question => ({ id, q, t: 'multi', o: QJUR, excl: 'None of the above', x: [{ id: 'detail', q: 'Please describe the nature and volume of your business with these jurisdictions', t: 'ta', when: (v: unknown) => ((v as string[] | undefined) || []).some(x => x !== 'None of the above') }] });
// 牌照题：Yes 上传牌照并填牌照号/监管机构；No / N/A 上传无需牌照的法律意见
function QLIC(id: string, q: string): Question {
  return { id, q, t: 'yna', x: [
    { id: 'no', q: 'Licence number', when: 'yes' },
    { id: 'reg', q: 'Regulator and jurisdiction', when: 'yes' },
    { id: 'doc', q: 'Licence', t: 'up', sub: 'Copy of the licence or screenshot from the regulator\'s public register', when: 'yes' },
    { id: 'legal', q: 'Legal assessment', t: 'up', sub: 'Legal assessment confirming that no licence is required', when: ['no', 'na'] },
  ] };
}
// 托管题：不是托管方时填写托管方并上传托管协议
function QCUS(id: string, q: string): Question {
  return { id, q, t: 'yn', x: [
    { id: 'name', q: 'Name of the custodial service provider', when: 'no' },
    { id: 'doc', q: 'Custody documents', t: 'up', sub: 'Custody agreement; custodian\'s licence / registration', when: 'no' },
  ] };
}
// FI 与 Web3 问卷共用的 AML/CTF 题
const QA: Record<string, Question> = {
  gov: { id: 'gov', q: 'Does the Board or a sub-committee regularly review compliance and AML matters? How often are compliance reports escalated to the Board or senior management?', t: 'yna', x: [{ id: 'freq', q: 'Frequency of escalation', t: 'freq', o: Q_FREQ, when: 'yes' }] },
  fatf: { id: 'fatf', q: 'Is your company subject to any AML/CTF regulations that are aligned with FATF standards?', t: 'yna' },
  policy: { id: 'policy', q: 'Does your company have a written AML/CTF programme, policies and procedures? When were they last updated?', t: 'yna', x: [{ id: 'date', q: 'Date of last update', t: 'date', when: 'yes' }] },
  uplift: { id: 'uplift', q: 'How often do you review and update your AML, CTF and Sanctions policies and procedures?', t: 'freq', o: Q_FREQ },
  idv: { id: 'idv', q: 'Does your company complete identification and verification of all customers prior to commencing business relationships?', t: 'yna', x: [QX('In what circumstances, and when, have business relationships commenced before completion of identification or verification?', 'no', { t: 'ta' })] },
  anon: { id: 'anon', q: 'Does your company permit the opening of anonymous accounts, or accounts for customers whose identity could not be identified or verified?', t: 'yna' },
  periodic: { id: 'periodic', q: 'Does your company have a policy on the frequency of periodic KYC/CDD review based on customer risk rating?', t: 'yna' },
  offcycle: { id: 'offcycle', q: 'Is there a mechanism to trigger an off-cycle review (e.g., adverse media, change in ownership or control, unusual transaction activity)?', t: 'yna' },
  hri: { id: 'hri', q: 'Does your company have any customers from industries considered high risk for AML/CTF purposes?', t: 'yna', x: [QX('Please state these industries', 'yes', { t: 'ta' })] },
  pep: { id: 'pep', q: 'Do you allow PEPs and their relatives and close associates to be onboarded as your customers?', t: 'yn', x: [{ id: 'ratio', q: 'Ratio of PEP customers over your entire customer population', t: 'pct', when: 'yes' }] },
  edd: { id: 'edd', q: 'Does your company perform Enhanced Due Diligence (EDD) on high-risk customers?', t: 'yna', x: [QX('Please explain', 'yes', { t: 'ta' })] },
  sanc: { id: 'sanc', q: 'Does your company perform sanctions screening on customers and transactions, including counterparties?', t: 'yna', x: [{ id: 'list', q: 'Which sanctions lists do you use?', t: 'multi', o: ['OFAC', 'UN', 'EU', 'HMT', 'MAS', 'Others'], when: 'yes', x: [QX('Other sanctions lists', 'Others', { id: 'other' })] }] },
  ongoing: { id: 'ongoing', q: 'Does your company conduct ongoing sanctions screening on customers and connected parties (e.g., beneficial owners, directors, authorised signatories)?', t: 'yna', x: [{ id: 'freq', q: 'Frequency', t: 'freq', o: Q_SCR_FREQ, when: 'yes' }] },
  tms: { id: 'tms', q: 'Does your company maintain a suspicious transaction monitoring system?', t: 'yna', x: [{ id: 'mode', q: 'Is transaction monitoring performed manually or automatically?', t: 'single', o: ['Manual', 'Automated', 'Both'], when: 'yes' }] },
  tune: { id: 'tune', q: 'How frequently are your transaction monitoring rules and thresholds reviewed and tuned?', t: 'freq', o: Q_FREQ },
  strs: { id: 'strs', q: 'How many Suspicious Activity/Transaction Reports (SARs/STRs) has your company filed with local authorities over the past 12 months?', t: 'num' },
  ia: { id: 'ia', q: 'Does your company have an internal audit function, or engage an independent third party, to assess the AML/CTF programme on a regular basis?', t: 'yna' },
  indep: { id: 'indep', q: 'Has your company undergone an independent AML audit within the past 12 months?', t: 'yna', x: [{ id: 'date', q: 'Audit date', t: 'date', when: 'yes' }, QX('Material findings and corrective action plans, including any outstanding items', 'yes', { id: 'find', t: 'ta' })] },
};
// A4.2.2 B2B 进出口：货物类别（进口 / 出口共用）
const B2B_GOODS: string[] = ['Commodities', 'Used / second-hand goods', 'Luxury goods', 'Military or defence-related goods', 'Chemicals or precursors', 'Precious metals or stones', 'Electronics or semiconductors', 'Drones, aerospace or navigation equipment', 'Oil, petroleum or energy products', 'Pharmaceutical / medical products', 'Agricultural commodities', 'Others'];
export const QN: Record<string, Questionnaire> = {
  fi: { t: 'Financial Institution Onboarding Questionnaire', src: 'MetaComp Pte. Ltd. — Compliance Due Diligence Questionnaire', num: 'sq', sec: [
    { t: 'Understanding Your Business', qs: [
      // 12-14 决定:自用判定改为直接问,不再从「开户目的只选了 Treasury」推断
      { id: 'selfuse', q: 'Will you use MetaComp\'s services solely for your own operations?', t: 'yn', sub: 'Answer Yes if the account is only for your own treasury and operating needs, not for serving your own clients' },
      { id: 'type', q: 'What type of Financial Institution is your company?', t: 'multi', o: ['Payment Service Provider (FIAT)', 'Investment Manager / Fund', 'Digital Payment Token (DPT) Service Provider / Virtual Asset Service Provider (VASP)', 'Trust or Company Service Provider', 'Money Lender / Credit or Financing Provider', 'Bank (commercial, retail, or correspondent banking)', 'Money Changer and Remittance', 'Insurance'] },
      { id: 'cust', q: 'What types of customers do you have business dealings with?', t: 'multi', o: ['Individual', 'Corporate', 'Partnership', 'Trust / Legal arrangement', 'Financial Institutions', 'Others'], x: [QX('Please specify', 'Others', { id: 'other' })] },
      { id: 'rel', q: 'What is the intended relationship with MetaComp? Select the products and services you will be using.', t: 'multi', o: ['POBO (Payment on Behalf Of)', 'COBO (Collection on Behalf Of)', 'Cross-border Remittance', 'FX / Currency Exchange', 'Buy/Sell Crypto', 'Crypto-to-Crypto Exchange', 'Wealth Products'] },
      { id: 'purpose', q: 'Purpose of opening the account', t: 'multi', o: ['Treasury / liquidity management', 'Correspondent account for conducting financial services (e.g. processing clients\' monies)', 'Others'], x: [QX('Underlying clients\' details', 'Correspondent account for conducting financial services (e.g. processing clients\' monies)', { id: 'clients', t: 'ta' }), QX('Please specify', 'Others', { id: 'other' })] },
      { id: 'nf2f', q: 'Does your company onboard customers non-face-to-face (i.e. over the internet, phone, etc.)?', t: 'yna' },
      QJ('jur', 'Do you have customers based in any of the following jurisdictions?'),
      { id: 'cash', q: 'Does your company accept physical cash from customers as a mode of payment, or allow redemption/payment proceeds to be issued in cash?', t: 'yna' },
    ] },
    { t: 'Governance & Compliance Function', qs: [QA.gov, { id: 'staff', q: 'How many staff are currently dedicated full-time to compliance and AML/CTF?', t: 'num' }, { id: 'escal', q: 'Does the compliance function have independent authority to escalate matters directly to the Board?', t: 'yna' }, { id: 'mlro', q: 'Please provide the details of your MLRO.', t: 'fields', o: [['Name'], ['Title'], ['Years of experience', 'num', 'years'], ['Professional background, including any prior roles in regulated financial institutions', 'ta']] }] },
    { t: 'AML/CTF Programme & Policies', qs: [QA.fatf, QA.policy, QA.uplift] },
    { t: 'Customer Due Diligence & Enhanced Due Diligence', qs: [QA.idv, QA.anon, QA.periodic, QA.offcycle, QA.hri, QA.pep, QA.edd] },
    { t: 'Screening (Sanctions, PEP & Adverse Media)', qs: [QA.sanc, QA.ongoing] },
    { t: 'Transaction Monitoring & Reporting', qs: [QA.tms, QA.tune, QA.strs] },
    { t: 'Sanctions & Regulatory History', qs: [
      { id: 'exam', q: 'Has your company received any regulatory examinations or inspections over the last three years?', t: 'yna', x: [{ id: 'find', q: 'Were there any material AML/CFT/Sanctions findings issued by the regulators?', t: 'yn', when: 'yes', x: [QX('Please provide details', 'yes', { id: 'det', t: 'ta' })] }] },
      { id: 'enf', q: 'Has your company had any regulatory or criminal enforcement or other actions in relation to violation of applicable laws and regulatory guidance, including AML laws or regulations, in the past five years?', t: 'yna', x: [QX('Please explain', 'yes', { t: 'ta' })] },
      { id: 'exit', q: 'Have you ever been exited or suspended by your partner bank?', t: 'yna', x: [{ id: 'bank', q: 'Bank name', t: 'text', when: 'yes' }, QX('Reason for exit or suspension', 'yes', { id: 'why', t: 'ta' })] },
    ] },
    { t: 'Anti-Bribery & Corruption', qs: [
      { id: 'abc', q: 'Does your company have documented policies and procedures to prevent, detect and report bribery and corruption?', t: 'yna', x: [QX('Please explain', 'no', { t: 'ta' })] },
    ] },
    { t: 'Training', qs: [
      { id: 'train', q: 'Do you conduct regular AML/CTF (and Anti-Bribery & Corruption) awareness training for new and existing staff?', t: 'yna', x: [{ id: 'freq', q: 'Training frequency', t: 'freq', o: Q_FREQ, when: 'yes' }, QX('Please explain why training was not conducted', 'no', { t: 'ta' })] },
    ] },
    { t: 'Data Security & Privacy', qs: [
      { id: 'incident', q: 'Have there been any significant data incidents in the last three years?', t: 'yna', x: [QX('Please provide details', 'yes', { t: 'ta' })] },
      { id: 'retain', q: 'Does your company have a policy for retaining customer identity records and transaction records?', t: 'yna', x: [{ id: 'period', q: 'Retention period', t: 'years', when: 'yes' }] },
      { id: 'breach', q: 'Does your company have a data breach notification / reporting process?', t: 'yna', x: [QX('Please describe the process', 'yes', { t: 'ta' })] },
    ] },
    { t: 'Audit', qs: [QA.ia, QA.indep] },
    { t: 'Agents & Outsourcing', qs: [
      { id: 'out', q: 'Please describe any agents or outsourcing arrangements (where applicable).', t: 'ta', opt: 1 },
    ] },
  ],
  // 12-14 决定:自用(第 1 节第 1 题选 Yes)只需 Section 1–3、10;选 No 展示全部板块
  scope: (f: Fields) => (f.q_fi_s0_selfuse === 'yes' ? [0, 1, 2, 9] : null), docs: [
    { id: 'docAml', t: 'AML/CTF Programme', items: ['AML/CTF policy and procedures, including KYC, EDD, KYC refresh, employee due diligence and training, transaction monitoring, SAR/STR, sanctions and PEP handling', 'Structure, position title and location of all department heads in Risk and Compliance (including CVs of key staff)', 'Details of any material outsourcing, particularly of Risk or Compliance functions'] },
    // 12-18（D-47）：牌照 / 注册登记副本独立成一格,固定材料三项
    { id: 'docLic', t: 'Regulatory licences or registrations', items: ['Copies of all regulatory licences or registrations'] },
    { id: 'docRisk', t: 'Risk Management & Governance', items: ['Anti-Bribery & Corruption policy and procedures', 'FATCA & CRS-related policy and procedures', 'Risk register', 'Customer complaint handling policy and procedures', 'Information security policy, including PCI-DSS certificate (where applicable)', 'Fraud risk policy and procedures (including investigations)', 'Breach reporting policy and procedures', 'Privacy policy and name of Privacy Officer (or equivalent)', 'Data retention policy and procedures', 'Data security policy and procedures', 'Information on any internal Quality Control / Quality Assurance or audit functions'] },
  ] },
  w3: { t: 'Web3.0 Onboarding Questionnaire', src: 'Enhanced Due Diligence — Crypto-Mining & Real World Asset (RWA) Tokenization Clients', num: 'q', intro: 'Complete the section(s) relevant to your business and attach the supporting documents listed. Incomplete responses may extend the review timeline.', pick: { id: 'scope', q: 'Which of these apply to your business?', o: [['mining', 'Crypto-mining'], ['rwa', 'Real World Asset (RWA) tokenisation'], ['defi', 'Decentralised finance / trading / exchange']] }, sec: [
    { v: 'mining', t: 'Crypto-Mining', qs: [
      { id: 'model', q: 'What is your business model?', t: 'multi', o: ['Mining services for third parties', 'Sale of mining equipment', 'Sale of hash power', 'Mining for own benefit'] },
      { id: 'loc', q: 'Where is/are your mining facility(ies) located (country/region)?', t: 'text', up: 'Lease agreement, operating permit, or business registration for the facility' },
      { id: 'equip', q: 'Is your mining equipment owned or leased?', t: 'single', o: ['Owned', 'Leased'], x: [
        { id: 'own', q: 'Purchase documents', t: 'up', sub: 'Contracts or invoices for the purchase of mining machines', when: 'Owned' },
        { id: 'lease', q: 'Lease documents', t: 'up', sub: 'Lease contracts or invoices for mining machines', when: 'Leased' },
        { id: 'photo', q: 'Photographs of the facility', t: 'up', sub: 'Photos showing the mining facility and equipment', when: (v: unknown) => !!v },
      ] },
      { id: 'pool', q: 'Do you mine via a mining pool?', t: 'yn', x: [{ id: 'name', q: 'Mining pool name', when: 'yes' }, { id: 'payout', q: 'Payout destination (wallet address, crypto exchange or VASP name)', when: 'yes' }] },
      { id: 'sof', q: 'Please provide evidence of source of funds corresponding to your business model.', t: 'upby', dep: 'model', none: 'Select your business model in question 1 to see the documents needed.', m: [['Mining services for third parties', 'Service contracts with customers'], ['Sale of mining equipment', 'Sale contracts / purchase orders / invoices'], ['Sale of hash power', 'Sales contracts / agreements with customers'], ['Mining for own benefit', 'SOF supporting documents', '3 months\' bank statements OR wallet holdings proof, cross-referenced to the mining pool payout address where applicable']] },
      { id: 'supplier', q: 'Please identify the supplier/counterparty and country of origin of the equipment.', t: 'fields', o: [['Supplier/counterparty of the equipment'], ['Country of origin of the equipment']], if: ['model', 'Sale of mining equipment'], up: 'Invoice / purchase order' },
      Object.assign(QJ('jur', 'Do you sell your mining equipment directly or indirectly to any of the following jurisdictions?'), { if: ['model', 'Sale of mining equipment'] }),
    ] },
    { v: 'rwa', t: 'Real World Asset (RWA) Tokenisation', qs: [
      { id: 'asset', q: 'What underlying asset class(es) are being tokenised?', t: 'multi', o: ['Real estate', 'Private credit / bonds', 'Commodities', 'Equities', 'Others'], x: [QX('Please specify', 'Others', { id: 'other' })] },
      { id: 'role', q: 'What is your platform\'s role?', t: 'multi', o: ['Issuer', 'Tokenisation-as-a-service provider for third-party issuers', 'Secondary marketplace for already-issued tokens'] },
      QLIC('lic', 'Are you authorised/licensed to issue/distribute/custodise RWA tokens in the jurisdiction where you are incorporated?'),
      QCUS('cust', 'Are you the custodian of the underlying real-world asset?'),
      QJ('jur', 'Do you deal with customers based in any of the following jurisdictions?'),
      { id: 'legal', q: 'What is the legal nature of a token holder\'s claim on the underlying asset (beneficial ownership, debt/contractual claim, or economic exposure only)? Is the custodian bankruptcy-remote from the issuer?', t: 'ta', up: 'Token terms / trust deed / legal structure memo' },
      { id: 'recon', q: 'How is on-chain token supply reconciled against off-chain asset holdings, and how often?', t: 'ta', up: 'Reconciliation policy / independent verification reports' },
      { id: 'kyc', q: 'Is KYC/accreditation maintained on token holders across secondary transfers, or is it lost once tokens leave the primary issuance platform?', t: 'ta', opt: 1, up: 'KYC / screening policy for secondary transfers' },
    ] },
    { v: 'defi', t: 'Non-FI Decentralised Finance / Trading / Exchange', qs: [
      { id: 'act', q: 'What is the nature of your activities?', t: 'multi', o: ['Spot crypto trading', 'Crypto derivatives', 'Margin trading', 'Perpetual futures', 'OTC trading', 'Market making', 'Brokerage', 'Exchange', 'Custody', 'Wallet services', 'Stablecoin services', 'Proprietary trading', 'Others'], x: [QX('Please specify', 'Others', { id: 'other' })] },
      QLIC('lic', 'Are you authorised/licensed to conduct the activities indicated above?'),
      QCUS('cust', 'Are you the custodian of the underlying crypto assets?'),
      QJ('jur', 'Do you deal with customers based in any of the following jurisdictions?'),
      { id: 'n', q: 'Total number of customers', t: 'fields', o: [['Active customers', 'num'], ['Non-active customers', 'num']] },
      { id: 'mix', q: 'Retail vs corporate customers', t: 'mix', o: ['% individual', '% corporate'] },
      { id: 'top', q: 'Top 10 customer jurisdictions', t: 'countries', max: 10 },
      QA.gov,
      QA.fatf,
      QA.policy,
      QA.uplift,
      QA.idv,
      QA.anon,
      QA.periodic,
      QA.offcycle,
      QA.hri,
      QA.pep,
      QA.edd,
      QA.sanc,
      QA.ongoing,
      QA.tms,
      QA.tune,
      QA.strs,
      QA.ia,
      QA.indep,
    ] },
  ] },
  b2b: { t: 'Import and Export Onboarding Questionnaire', src: 'Enhanced Due Diligence — Import and Export', num: 'sq', intro: 'Complete the section(s) relevant to your business and attach the supporting documents listed. Incomplete responses may extend the review timeline.', sec: [
    { t: 'Your Import / Export Business', qs: [
      { id: 'principal', q: 'Is import/export your principal business activity?', t: 'yn', x: [{ id: 'main', q: 'What is your principal business activity?', t: 'ta', when: 'no' }] },
      { id: 'years', q: 'How long have you conducted import/export activities?', t: 'years', up: 'Lease agreement, operating permit, or business registration for the facility' },
      { id: 'custInd', q: 'Which industry is your customer under?', t: 'ta', ph: 'e.g. electronics manufacturing, construction, FMCG wholesale' },
      { id: 'premises', q: 'Do you maintain physical offices, warehouses or operating premises?', t: 'yn', x: [{ id: 'detail', q: 'Provide details of warehouses, factories and distribution facilities', t: 'ta', when: 'yes' }] },
    ] },
    { t: 'Goods and Trade Flows', qs: [
      { id: 'imp', q: 'What products/goods are imported?', t: 'multi', o: B2B_GOODS, x: [QX('Please specify', 'Others', { id: 'other' })], up: 'Invoices, contracts with suppliers, etc.' },
      { id: 'impJur', q: 'Please provide the top 5 import countries', t: 'countries', max: 5 },
      { id: 'exp', q: 'What products/goods are exported?', t: 'multi', o: B2B_GOODS, x: [QX('Please specify', 'Others', { id: 'other' })] },
      { id: 'expJur', q: 'Please provide the top 5 export countries', t: 'countries', max: 5 },
      { id: 'hs', q: 'Provide the Harmonized System commodity codes for the principal goods (if applicable)', t: 'ta', opt: 1, ph: 'e.g. 8542.31 — electronic integrated circuits' },
    ] },
    { t: 'Manufacturing and Suppliers', qs: [
      { id: 'made', q: 'Are the goods manufactured by you?', t: 'yn', x: [{ id: 'who', q: 'Provide the manufacturers / suppliers', t: 'ta', when: 'no' }] },
      { id: 'sup', q: 'Please provide the top 5 suppliers', t: 'ta', up: 'Invoice or contract signed with suppliers' },
    ] },
    { t: 'Licensing and Sanctions', qs: [
      { id: 'lic', q: 'Are any goods subject to export licensing?', t: 'yn', x: [
        { id: 'detail', q: 'Which goods, and under which licensing regime?', t: 'ta', when: 'yes' },
        { id: 'doc', q: 'Export licences', t: 'up', sub: 'Copies of the export licences or permits', when: 'yes' },
      ] },
      { id: 'sanc', q: 'Are any goods subject to sanctions restrictions?', t: 'yn', x: [
        { id: 'detail', q: 'Which goods, and which sanctions programmes apply?', t: 'ta', when: 'yes' },
      ] },
    ] },
    { t: 'Logistics', qs: [
      { id: 'ship', q: 'Please provide details of your shipping companies or freight forwarders, ports of origin and destination ports', t: 'fields', o: [['Shipping companies or freight forwarders', 'ta'], ['Ports of origin'], ['Destination ports']], up: 'Bills of lading; airway bills; packing lists; customs declarations; certificates of origin' },
    ] },
  ] },
};
// Web3 默认勾选的板块：按 Industry L2（第 11 版代码：V10.03 托管不预勾，自营投资 V10.04、挖矿 V10.05、技术 V10.06）
export const W3_SCOPE: Record<string, string[]> = { 'V10.01': ['defi'], 'V10.02': ['rwa'], 'V10.04': ['defi'], 'V10.05': ['mining'], 'V10.06': ['defi'] };

export const qk = (n: string, path: string) => `q_${n}_${path}`;
export function qHit(v: unknown, when: When | undefined): boolean {
  if (typeof when === 'function')
    return when(v);
  if (Array.isArray(when))
    return when.some(w => qHit(v, w));

  return when === 'any' || (Array.isArray(v) ? v.includes(when) : v === when);
}
/** 条件题(if):所依赖的选项未选中时隐藏 */
export const qOff = (s: KycState, n: string, q: Question, p: string) => !!q.if && !qHit(s.f[qk(n, p.replace(/[^_]+$/, q.if[0]))], q.if[1]);

/** 当前可见的板块(保留原编号) */
export function qSecs(s: KycState, n: string): [QSection, number][] {
  const Q = QN[n];
  const f = s.f;
  if (Q.pick) {
    const on: string[] = f[qk(n, Q.pick.id)] || [];

    return Q.sec.map((x, i) => [x, i] as [QSection, number]).filter(([x]) => on.includes(x.v!));
  }
  const sc = Q.scope?.(f);

  return Q.sec.map((x, i) => [x, i] as [QSection, number]).filter(([, i]) => !sc || sc.includes(i));
}

/** 进入问卷时预填已知信息(只填空值) */
export function qDefaults(s: KycState, n: string): Fields {
  const r: Fields = {};
  if (n === 'fi') {
    const v = [...(s.services.includes('dpt') ? ['Buy/Sell Crypto'] : []), ...(s.services.some(x => x === 'fwealth' || x === 'twealth') ? ['Wealth Products'] : [])];
    if (s.f[qk(n, 's0_rel')] === undefined && v.length)
      r[qk(n, 's0_rel')] = v;
  }
  if (n === 'w3') {
    const v = W3_SCOPE[s.f.industryL2];
    if (s.f[qk(n, 'scope')] === undefined && v)
      r[qk(n, 'scope')] = [...v];
  }

  return r;
}

/** 递归收集必填字段 */
export function qReq(s: KycState, n: string): string[] {
  const Q = QN[n];
  const f = s.f;
  const r: string[] = [];
  if (!Q)
    return r;
  const walk = (q: Question, p: string, opt?: number) => {
    const k = qk(n, p);
    if (qOff(s, n, q, p))
      return;
    const o = opt || q.opt;
    if (q.t === 'fields' || q.t === 'mix') {
      q.o!.forEach((_, i) => {
        if (!o)
          r.push(`${k}_${i}`);
      });
    }
    else if (q.t === 'upby') {
      const on: string[] = f[qk(n, p.replace(/[^_]+$/, q.dep!))] || [];
      q.m!.forEach((m, i) => {
        if (!o && on.includes(m[0]))
          r.push(`${k}_${i}`);
      });
    }
    else if (q.t !== 'info' && !o) {
      r.push(k);
    }
    if (q.up && !o)
      r.push(`${k}_up`);
    (q.x || []).forEach((x) => {
      if (qHit(f[k], x.when))
        walk(x, `${p}_${x.id}`, o);
    });
  };
  if (Q.pick)
    r.push(qk(n, Q.pick.id));
  qSecs(s, n).forEach(([sec, si]) => sec.qs.forEach(q => walk(q, `s${si}_${q.id}`)));
  (Q.docs || []).forEach(d => r.push(qk(n, d.id)));
  r.push(qk(n, 'declOk'));

  return r;
}
