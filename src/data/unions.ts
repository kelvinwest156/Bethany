import type { SubUnionId } from '../types';

export interface SubUnionMeta {
  id: SubUnionId;
  name: string;
  fullName: string;
  motto: string;
  /** Primary brand swatch */
  primary: string;
  /** Secondary brand swatch */
  secondary: string;
  /** Optional third accent swatch */
  tertiary?: string;
  /** Soft light-theme surface tint */
  softBg: string;
  /** Border accent on light surfaces */
  border: string;
  /** High-contrast badge background */
  badgeBg: string;
  /** High-contrast badge text */
  badgeText: string;
  /** Badge ring/accent border */
  badgeRing: string;
  /** High-contrast readable text color on warm white cards */
  textOnLight: string;
  /** Progress bar gradient / fill */
  barFill: string;
  colorSummary: string;
}

export const SUB_UNIONS: Record<SubUnionId, SubUnionMeta> = {
  GHAMSU: {
    id: 'GHAMSU',
    name: 'GHAMSU',
    fullName: 'Ghana Methodist Students’ Union',
    motto: 'Raising vibrant Methodist students in worship, Word & service',
    primary: '#FACC15', // Yellow main
    secondary: '#1D4ED8', // Blue secondary
    tertiary: '#FFFFFF', // White secondary
    softBg: '#FEFCE8',
    border: '#FDE047',
    badgeBg: '#FACC15',
    badgeText: '#1E3A8A',
    badgeRing: '#1D4ED8',
    textOnLight: '#1E40AF',
    barFill: 'linear-gradient(90deg, #EAB308 0%, #1D4ED8 100%)',
    colorSummary: 'Yellow · Blue · White',
  },
  EPSU: {
    id: 'EPSU',
    name: 'EPSU',
    fullName: 'Evangelical Presbyterian Students’ Union',
    motto: 'Rooted in Scripture, united in grace & campus mission',
    primary: '#721C34', // Deep Wine main
    secondary: '#FFFFFF', // White secondary
    softBg: '#FDF2F5',
    border: '#E5B4C2',
    badgeBg: '#721C34',
    badgeText: '#FFFFFF',
    badgeRing: '#9D2D4D',
    textOnLight: '#721C34',
    barFill: 'linear-gradient(90deg, #721C34 0%, #A83858 100%)',
    colorSummary: 'Deep Wine · White',
  },
  ZISAM: {
    id: 'ZISAM',
    name: 'ZISAM',
    fullName: 'Zion Students’ Association & Movement',
    motto: 'Steadfast in faith, bold in fellowship & joyful community',
    primary: '#18181B', // Black main
    secondary: '#2DD4BF', // Light Teal secondary
    tertiary: '#FFFFFF', // White secondary
    softBg: '#F0FDFA',
    border: '#99F6E4',
    badgeBg: '#18181B',
    badgeText: '#5EEAD4',
    badgeRing: '#2DD4BF',
    textOnLight: '#0F766E',
    barFill: 'linear-gradient(90deg, #18181B 0%, #14B8A6 100%)',
    colorSummary: 'Black · Light Teal · White',
  },
  Associates: {
    id: 'Associates',
    name: 'Associates',
    fullName: 'Associates Protestant Fellowship',
    motto: 'Welcoming every sister church & campus believer in one family',
    primary: '#38BDF8', // Light Blue main
    secondary: '#64748B', // Gray secondary
    softBg: '#F0F9FF',
    border: '#BAE6FD',
    badgeBg: '#E0F2FE',
    badgeText: '#0369A1',
    badgeRing: '#64748B',
    textOnLight: '#0369A1',
    barFill: 'linear-gradient(90deg, #38BDF8 0%, #64748B 100%)',
    colorSummary: 'Light Blue · Gray',
  },
};

export const SUB_UNION_LIST: SubUnionMeta[] = [
  SUB_UNIONS.GHAMSU,
  SUB_UNIONS.EPSU,
  SUB_UNIONS.ZISAM,
  SUB_UNIONS.Associates,
];

export const CENTRAL_EXEC_ROLES = [
  '',
  'PU President',
  'PU Vice President',
  'PU General Secretary',
  'PU Organizing Secretary',
  'PU Financial Secretary',
  'PU Prayer Secretary',
  'PU Choir & Worship Director',
  'PU Media & Tech Lead',
  'PU Welfare Coordinator',
];

export const SUB_UNION_ROLES = [
  'Member',
  'Sub-Union President',
  'Sub-Union Vice President',
  'Sub-Union Secretary',
  'Sub-Union Organizer',
  'Sub-Union Treasurer',
  'Sub-Union Prayer Coord.',
  'Sub-Union Bible Study Coord.',
];
