import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import {
  ALLOWED_FOLDERS,
  detectFileTypeFromName,
  formatBytes,
  hasAllowedModExtension,
  hashPasswordScrypt,
  isPublicExternalUrl,
  isValidSafeFileName,
  MAX_TEXT_CONTENT_CHARS,
  MAX_UPLOAD_BYTES,
  normalizeHttpUrl,
  resolveSafePath,
  SAFE_ID_REGEX,
  SAFE_SLUG_REGEX,
  sanitizeIdentifier,
  sha256Short,
  signSessionToken,
  verifyPasswordScrypt,
  verifyPlainPasscodeTimingSafe,
  verifySessionToken,
} from './server/security.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'game_data');
const GAME_FILES_DIR = path.join(DATA_DIR, 'game_files');
const MODS_LIBRARY_DIR = path.join(DATA_DIR, 'mods_library');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');
const ADMIN_AUTH_PATH = path.join(DATA_DIR, 'admin_auth.json');

// Signing secret stays strictly in server memory if SESSION_SECRET env var is unset
const SESSION_SECRET = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

const revokedTokens = new Set<string>();
const loginFailures = new Map<string, { count: number; resetAt: number }>();

type ModCategory = 'Vehicles' | 'Maps' | 'Textures' | 'Scripts' | 'Audio';
type FileFolder = 'root' | 'config' | 'data' | 'scripts' | 'vehicles' | 'mods';
type LinkCategory = 'Launch' | 'Download' | 'Mirror' | 'Community' | 'Support';

interface ServerModEntry {
  id: string;
  name: string;
  category: ModCategory;
  version: string;
  author: string;
  size: string;
  summary: string;
  installPath: string;
  targetFolder: FileFolder;
  downloadUrl: string;
  imageUrl: string;
  enabled: boolean;
  loadOrder: number;
  sourceFiles: { fileName: string; sizeBytes: number; checksum: string }[];
  deployedFiles: string[];
  ownerId: string;
}

interface ServerFileEntry {
  id: string;
  fileName: string;
  folder: FileFolder;
  fileType: 'ini' | 'json' | 'xml' | 'meta' | 'cfg' | 'txt' | 'archive';
  version: string;
  sizeLabel: string;
  checksum: string;
  notes: string;
  downloadUrl: string;
  content: string;
  deployedByModId?: string;
  ownerId: string;
}

interface ServerLinkEntry {
  id: string;
  slug: string;
  label: string;
  category: LinkCategory;
  url: string;
  description: string;
  featured: boolean;
  ownerId: string;
}

interface ServerPatchNote {
  id: string;
  version: string;
  title: string;
  releaseDate: string;
  summary: string;
  imageUrl: string;
  highlights: string[];
  ownerId: string;
}

interface ServerConfig {
  id: string;
  title: string;
  tagline: string;
  buildVersion: string;
  installSize: string;
  heroImageUrl: string;
  primaryLaunchSlug: string;
  installerSlug: string;
  announcement: string;
  gameClosed?: boolean;
  gameClosedMessage?: string;
  updatedBy: string;
}

interface CatalogState {
  config: ServerConfig;
  mods: ServerModEntry[];
  gameFiles: ServerFileEntry[];
  links: ServerLinkEntry[];
  patchNotes: ServerPatchNote[];
}

interface StoredAdminAuth {
  hash: string;
  salt: string;
  claimedAt: string;
}

const DEFAULT_CATALOG: CatalogState = {
  config: {
    id: 'main',
    title: 'Bharat Launcher',
    tagline:
      'Custom open-world build featuring Mumbai coastal streets, Indian street vehicles, monsoon shaders, and managed mod packs.',
    buildVersion: '2.4.1',
    installSize: '68.4 GB',
    heroImageUrl: '/src/assets/images/gta_mumbai_hero_1798110809240.jpg',
    primaryLaunchSlug: 'play',
    installerSlug: 'download',
    announcement:
      'Build 2.4.1 is live with updated Mumbai flyover LODs, balanced auto-rickshaw handling, and faster script loading.',
    gameClosed: false,
    gameClosedMessage: '',
    updatedBy: 'admin',
  },
  mods: [
    {
      id: 'desifleet-vehicles',
      name: 'Desi Fleet Vehicle Pack',
      category: 'Vehicles',
      version: '3.2.0',
      author: 'MumbaiModLab',
      size: '1.8 GB',
      summary:
        'Adds 24 detailed Indian street cars, classic sedans, black-and-yellow auto-rickshaws, and vintage cruiser motorcycles with custom engine audio.',
      installPath: 'vehicles/desifleet.cfg',
      targetFolder: 'vehicles',
      downloadUrl: 'https://example.com/gta-indian/desifleet-v3.2.zip',
      imageUrl: '/src/assets/images/mod_vehicles_pack_1798110808943.jpg',
      enabled: true,
      loadOrder: 10,
      sourceFiles: [
        {
          fileName: 'desifleet.cfg',
          sizeBytes: 184,
          checksum: '',
        },
      ],
      deployedFiles: ['vehicles/desifleet.cfg'],
      ownerId: 'admin',
    },
    {
      id: 'city-mumbai',
      name: 'Mumbai City Pack',
      category: 'Maps',
      version: '2.4.1',
      author: 'BharatWorld',
      size: '4.2 GB',
      summary:
        'Worli Koliwada to Bandra–Worli Sea Link & Marine Drive. Landmarks: Sea Link & Gateway Harbor. Airport: CSMIA (BOM).',
      installPath: 'mods/city_mumbai.ini',
      targetFolder: 'mods',
      downloadUrl: '',
      imageUrl: '/src/assets/images/mod_mumbai_map_1798110811114.jpg',
      enabled: true,
      loadOrder: 20,
      sourceFiles: [{ fileName: 'city_mumbai.ini', sizeBytes: 0, checksum: '' }],
      deployedFiles: ['mods/city_mumbai.ini'],
      ownerId: 'admin',
    },
    {
      id: 'city-ahmedabad',
      name: 'Ahmedabad City Pack',
      category: 'Maps',
      version: '2.4.1',
      author: 'BharatWorld',
      size: '2.9 GB',
      summary:
        'Manek Chowk to Sabarmati Riverfront. Landmarks: Teen Darwaza & Adalaj Stepwell. Airport: SVPI (AMD).',
      installPath: 'mods/city_ahmedabad.ini',
      targetFolder: 'mods',
      downloadUrl: '',
      imageUrl: '/src/assets/images/city_ahmedabad_dusk_1798138806485.jpg',
      enabled: true,
      loadOrder: 21,
      sourceFiles: [{ fileName: 'city_ahmedabad.ini', sizeBytes: 0, checksum: '' }],
      deployedFiles: ['mods/city_ahmedabad.ini'],
      ownerId: 'admin',
    },
    {
      id: 'city-kochi',
      name: 'Kochi City Pack',
      category: 'Maps',
      version: '2.4.1',
      author: 'BharatWorld',
      size: '2.4 GB',
      summary:
        'Fort Kochi to MG Road Harbour. Landmarks: Backwater Canal & Chinese Fishing Nets. Airport: Cochin Int’l (COK).',
      installPath: 'mods/city_kochi.ini',
      targetFolder: 'mods',
      downloadUrl: '',
      imageUrl: '/src/assets/images/city_kochi_dusk_1798138807064.jpg',
      enabled: true,
      loadOrder: 22,
      sourceFiles: [{ fileName: 'city_kochi.ini', sizeBytes: 0, checksum: '' }],
      deployedFiles: ['mods/city_kochi.ini'],
      ownerId: 'admin',
    },
    {
      id: 'city-delhi',
      name: 'New Delhi City Pack',
      category: 'Maps',
      version: '2.4.1',
      author: 'BharatWorld',
      size: '3.6 GB',
      summary:
        'Connaught Place to Kartavya Path. Landmarks: Connaught Circle & India Gate. Airport: IGI (DEL).',
      installPath: 'mods/city_delhi.ini',
      targetFolder: 'mods',
      downloadUrl: '',
      imageUrl: '/src/assets/images/city_delhi_dusk_1798138806998.jpg',
      enabled: true,
      loadOrder: 23,
      sourceFiles: [{ fileName: 'city_delhi.ini', sizeBytes: 0, checksum: '' }],
      deployedFiles: ['mods/city_delhi.ini'],
      ownerId: 'admin',
    },
    {
      id: 'city-chennai',
      name: 'Chennai City Pack',
      category: 'Maps',
      version: '2.4.1',
      author: 'BharatWorld',
      size: '3.1 GB',
      summary:
        'T. Nagar Bazaar to Marina Beach. Landmarks: Indo-Saracenic Palace & Marina Beach. Airport: Chennai Int’l (MAA).',
      installPath: 'mods/city_chennai.ini',
      targetFolder: 'mods',
      downloadUrl: '',
      imageUrl: '/src/assets/images/city_chennai_dusk_1798138807771.jpg',
      enabled: true,
      loadOrder: 24,
      sourceFiles: [{ fileName: 'city_chennai.ini', sizeBytes: 0, checksum: '' }],
      deployedFiles: ['mods/city_chennai.ini'],
      ownerId: 'admin',
    },
    {
      id: 'city-thiruvananthapuram',
      name: 'Thiruvananthapuram City Pack',
      category: 'Maps',
      version: '2.4.1',
      author: 'BharatWorld',
      size: '2.2 GB',
      summary:
        'MG Road to Kovalam Lighthouse Coast. Landmarks: Sacred Pond & Golden Gopuram. Airport: Trivandrum Int’l (TRV).',
      installPath: 'mods/city_thiruvananthapuram.ini',
      targetFolder: 'mods',
      downloadUrl: '',
      imageUrl: '/src/assets/images/city_trivandrum_dusk_1798138807698.jpg',
      enabled: true,
      loadOrder: 25,
      sourceFiles: [{ fileName: 'city_thiruvananthapuram.ini', sizeBytes: 0, checksum: '' }],
      deployedFiles: ['mods/city_thiruvananthapuram.ini'],
      ownerId: 'admin',
    },
    {
      id: 'monsoon-retexture-4k',
      name: 'Monsoon Reflections & Road Textures',
      category: 'Textures',
      version: '1.9.4',
      author: 'RainFrame',
      size: '2.6 GB',
      summary:
        'Replaces asphalt, cobblestones, signage, and wet puddle shaders with realistic evening monsoon reflections and warm streetlamp glow.',
      installPath: 'config/monsoon_graphics.ini',
      targetFolder: 'config',
      downloadUrl: 'https://example.com/gta-indian/monsoon-textures-1.9.4.zip',
      imageUrl: '/src/assets/images/mod_textures_rain_1798110812372.jpg',
      enabled: true,
      loadOrder: 30,
      sourceFiles: [
        {
          fileName: 'monsoon_graphics.ini',
          sizeBytes: 186,
          checksum: '',
        },
      ],
      deployedFiles: ['config/monsoon_graphics.ini'],
      ownerId: 'admin',
    },
    {
      id: 'indian-traffic-ai',
      name: 'Indian Traffic & Horn AI',
      category: 'Scripts',
      version: '1.4.2',
      author: 'RudraBuild',
      size: '14 MB',
      summary:
        'Adjusts traffic density, lane discipline, evening rush spawning, and rickshaw horn cadence around market intersections.',
      installPath: 'scripts/indian_traffic.ini',
      targetFolder: 'scripts',
      downloadUrl: 'https://example.com/gta-indian/indian-traffic-1.4.2.zip',
      imageUrl: '',
      enabled: true,
      loadOrder: 40,
      sourceFiles: [
        {
          fileName: 'indian_traffic.ini',
          sizeBytes: 213,
          checksum: '',
        },
      ],
      deployedFiles: ['scripts/indian_traffic.ini'],
      ownerId: 'admin',
    },
    {
      id: 'street-radio-mix',
      name: 'Mumbai Night Radio Stations',
      category: 'Audio',
      version: '1.2.0',
      author: 'SoundDeckIN',
      size: '640 MB',
      summary:
        'Adds three custom in-car radio channels with ambient city chatter, classic indie rock, and late-night coastal beats.',
      installPath: 'mods/mumbai_radio.cfg',
      targetFolder: 'mods',
      downloadUrl: 'https://example.com/gta-indian/radio-mix-1.2.zip',
      imageUrl: '',
      enabled: false,
      loadOrder: 50,
      sourceFiles: [
        {
          fileName: 'mumbai_radio.cfg',
          sizeBytes: 132,
          checksum: '',
        },
      ],
      deployedFiles: [],
      ownerId: 'admin',
    },
  ],
  gameFiles: [
    {
      id: 'indian-traffic-ini',
      fileName: 'indian_traffic.ini',
      folder: 'scripts',
      fileType: 'ini',
      version: '1.4.2',
      sizeLabel: '213 B',
      checksum: '',
      notes: 'Main traffic density and spawn weights for autos, scooters, taxis, and sedans.',
      downloadUrl: '',
      content: `[Traffic]\nGlobalDensity=1.25\nRushHourMultiplier=1.45\nAutoRickshawWeight=32\nScooterWeight=28\nClassicSedanWeight=18\nSportsCoupeWeight=6\nHornFrequencyMs=4200\n\n[Zones]\nMarineDrive=0.95\nMarketAlley=1.60\nSeaBridge=0.75\n`,
      deployedByModId: 'indian-traffic-ai',
      ownerId: 'admin',
    },
    {
      id: 'manifest-json',
      fileName: 'edition_manifest.json',
      folder: 'root',
      fileType: 'json',
      version: '2.4.1',
      sizeLabel: '245 B',
      checksum: '',
      notes: 'Launcher build manifest verifying active version, required packs, and executable entry.',
      downloadUrl: '',
      content: `{\n  "edition": "GTA Indian Edition",\n  "build": "2.4.1",\n  "executable": "GTALauncher.exe",\n  "channel": "stable",\n  "playUrl": "https://bharat-i.ai.studio",\n  "requiredPacks": [\n    "desifleet",\n    "mumbai_coast",\n    "monsoon4k"\n  ]\n}\n`,
      ownerId: 'admin',
    },
    {
      id: 'handling-auto-meta',
      fileName: 'handling_auto.meta',
      folder: 'vehicles',
      fileType: 'meta',
      version: '3.2.0',
      sizeLabel: '360 B',
      checksum: '',
      notes: 'Custom suspension, grip, and braking curves tuned for the three-wheel auto-rickshaw.',
      downloadUrl: '',
      content: `<?xml version="1.0" encoding="UTF-8"?>\n<CHandlingDataMgr>\n  <HandlingData>\n    <Item type="CHandlingData">\n      <handlingName>AUTORICK</handlingName>\n      <fMass value="680.0" />\n      <fInitialDriveForce value="0.22" />\n      <fInitialDriveMaxFlatVel value="82.0" />\n      <fBrakeForce value="0.65" />\n      <fTractionCurveMax value="1.85" />\n    </Item>\n  </HandlingData>\n</CHandlingDataMgr>\n`,
      ownerId: 'admin',
    },
    {
      id: 'monsoon-graphics-ini',
      fileName: 'monsoon_graphics.ini',
      folder: 'config',
      fileType: 'ini',
      version: '1.9.4',
      sizeLabel: '186 B',
      checksum: '',
      notes: 'Balanced warm-amber evening color grading and wet puddle reflection presets.',
      downloadUrl: '',
      content: `[GLOBAL]\nUseEffect=true\n\n[ENVIRONMENT]\nRainWetness=0.82\nStreetLampIntensity=1.35\nSkyWarmth=1.18\nReflectionSharpness=0.90\n\n[PERFORMANCE]\nAnisotropicFiltering=16\nShadowCascades=3\n`,
      deployedByModId: 'monsoon-retexture-4k',
      ownerId: 'admin',
    },
    {
      id: 'install-readme-txt',
      fileName: 'INSTALL_GUIDE.txt',
      folder: 'data',
      fileType: 'txt',
      version: '2.4.1',
      sizeLabel: '290 B',
      checksum: '',
      notes: 'Quick installation checklist for players updating manually from build 2.3.x.',
      downloadUrl: '',
      content: `GTA Indian Edition - Install Guide (Build 2.4.1)\n==============================================\n1. Use the Mod Manager to scan, upload, and deploy custom mods.\n2. Enabled mods are automatically deployed to game_data/game_files/.\n3. Launch from the dashboard using the Play Bharat I button.\n`,
      ownerId: 'admin',
    },
  ],
  links: [
    {
      id: 'link-play',
      slug: 'play',
      label: 'Play Bharat I',
      category: 'Launch',
      url: 'https://bharat-i.ai.studio',
      description: 'Primary GTA Indian Edition web launch destination.',
      featured: true,
      ownerId: 'admin',
    },
    {
      id: 'link-download',
      slug: 'download',
      label: 'Download Installer',
      category: 'Download',
      url: 'https://example.com/gta-indian-edition/installer-v2.4.1',
      description: 'Full launcher installer package for Windows PC.',
      featured: true,
      ownerId: 'admin',
    },
    {
      id: 'link-mirror-1',
      slug: 'mirror-1',
      label: 'Mod Pack Mirror (Direct)',
      category: 'Mirror',
      url: 'https://example.com/gta-indian-edition/mirrors/full-modpack',
      description: 'Backup direct download mirror for the Mumbai map and Desi Fleet pack.',
      featured: true,
      ownerId: 'admin',
    },
    {
      id: 'link-discord',
      slug: 'discord',
      label: 'Community Server',
      category: 'Community',
      url: 'https://discord.com',
      description: 'Report bugs, share screenshots, and vote on the next vehicle pack.',
      featured: true,
      ownerId: 'admin',
    },
    {
      id: 'link-support',
      slug: 'support',
      label: 'Setup & Troubleshooting',
      category: 'Support',
      url: 'https://example.com/gta-indian-edition/docs/setup',
      description: 'Common fixes for mod load order, crash logs, and missing textures.',
      featured: false,
      ownerId: 'admin',
    },
  ],
  patchNotes: [
    {
      id: 'patch-2-4-1',
      version: '2.4.1',
      title: 'Mumbai Flyover LODs & Monsoon Lighting Update',
      releaseDate: 'December 2026',
      summary:
        'Improves distant highway flyover pop-in along Marine Drive, refines evening wet asphalt reflections, and fixes auto-rickshaw braking balance.',
      imageUrl: '/src/assets/images/gta_mumbai_hero_1798110809240.jpg',
      highlights: [
        'Connected Play Bharat I button to bharat-i.ai.studio.',
        'Added server-side mod scanning, upload, and safe directory deployment.',
        'Added password/token admin protection for file and link modifications.',
      ],
      ownerId: 'admin',
    },
    {
      id: 'patch-2-3-0',
      version: '2.3.0',
      title: 'Desi Fleet Vehicle Pack v3.2',
      releaseDate: 'November 2026',
      summary:
        'Introduces 24 Indian street vehicles with custom night lighting, license plates, and reworked engine sound loops.',
      imageUrl: '/src/assets/images/mod_vehicles_pack_1798110808943.jpg',
      highlights: [
        'Added vintage cruiser motorcycle with wet garage spawn location.',
        'Improved interior dashboard lighting at dusk.',
        'Separated traffic spawn weights into scripts/indian_traffic.ini.',
      ],
      ownerId: 'admin',
    },
    {
      id: 'patch-2-2-0',
      version: '2.2.0',
      title: 'Marine Drive Coast Expansion',
      releaseDate: 'October 2026',
      summary:
        'Expands the southern coastal boulevard with market alleys, new pedestrian walkways, and twilight skyline lighting.',
      imageUrl: '/src/assets/images/mod_mumbai_map_1798110811114.jpg',
      highlights: [
        'Added illuminated cable-stayed sea bridge landmark.',
        'Updated minimap tiles for coastal expressway exits.',
      ],
      ownerId: 'admin',
    },
  ],
};

function ensureDirectories() {
  fs.mkdirSync(GAME_FILES_DIR, { recursive: true });
  fs.mkdirSync(MODS_LIBRARY_DIR, { recursive: true });
  for (const folder of ALLOWED_FOLDERS) {
    fs.mkdirSync(path.join(GAME_FILES_DIR, folder), { recursive: true });
  }
}

const DEFAULT_MOD_FILE_CONTENTS: Record<string, Record<string, string>> = {
  'desifleet-vehicles': {
    'desifleet.cfg': `[DesiFleet]\nPackVersion=3.2.0\nAutoRickshaw=enabled\nClassicSedan=enabled\nCruiserBike=enabled\nCustomAudio=true\nPlatePrefix=MH01\n`,
  },
  'city-mumbai': {
    'city_mumbai.ini': `[City]\nCityId=mumbai\nEnabled=true\nName=Mumbai\nSubtitle=Worli Koliwada to Bandra-Worli Sea Link & Marine Drive\nLandmark=Maximum City · Sea Link & Gateway Harbor\nAirportName=CSMIA Mumbai Airport\nAirportCode=BOM\nPoliceName=Mumbai Police\nHospitalName=Lilavati Hospital\nRadioStation=MUMBAI FM 98.3 · DESI BEATS\nWaterLabel=Arabian Sea\nWaterMapColor=#152b38\nGroundMapColor=#1b2027\nAccentHex=#e6b347\nTrafficDensityScale=1.15\nRainWetnessScale=1.10\nFogDensityScale=1.00\n`,
  },
  'city-ahmedabad': {
    'city_ahmedabad.ini': `[City]\nCityId=ahmedabad\nEnabled=true\nName=Ahmedabad\nSubtitle=Manek Chowk to Sabarmati Riverfront\nLandmark=Teen Darwaza & Adalaj Stepwell\nAirportName=SVPI Ahmedabad Airport\nAirportCode=AMD\nPoliceName=Ahmedabad Police\nHospitalName=Civil Hospital Asarwa\nRadioStation=AMDAVAD FM 93.5 · GARBA BEATS\nWaterLabel=Sabarmati River\nWaterMapColor=#183640\nGroundMapColor=#262119\nAccentHex=#f59e0b\nTrafficDensityScale=1.00\nRainWetnessScale=0.85\nFogDensityScale=0.95\n`,
  },
  'city-kochi': {
    'city_kochi.ini': `[City]\nCityId=kochi\nEnabled=true\nName=Kochi\nSubtitle=Fort Kochi to MG Road Harbour\nLandmark=Backwater Canal & Fishing Nets\nAirportName=Cochin Int'l Airport\nAirportCode=COK\nPoliceName=Kerala Police\nHospitalName=Aster Medcity Kochi\nRadioStation=KOCHI FM 91.9 · MALABAR GROOVE\nWaterLabel=Kochi Backwaters\nWaterMapColor=#123837\nGroundMapColor=#18241d\nAccentHex=#34d399\nTrafficDensityScale=0.90\nRainWetnessScale=1.20\nFogDensityScale=1.10\n`,
  },
  'city-delhi': {
    'city_delhi.ini': `[City]\nCityId=delhi\nEnabled=true\nName=New Delhi\nSubtitle=Connaught Place to Kartavya Path\nLandmark=Connaught Circle & India Gate\nAirportName=IGI New Delhi Airport\nAirportCode=DEL\nPoliceName=Delhi Police\nHospitalName=AIIMS New Delhi\nRadioStation=DELHI FM 104.0 · CAPITAL HEAT\nWaterLabel=Yamuna River\nWaterMapColor=#1a2f3b\nGroundMapColor=#241d1a\nAccentHex=#fb923c\nTrafficDensityScale=1.25\nRainWetnessScale=0.80\nFogDensityScale=1.25\n`,
  },
  'city-chennai': {
    'city_chennai.ini': `[City]\nCityId=chennai\nEnabled=true\nName=Chennai\nSubtitle=T. Nagar Bazaar to Marina Beach\nLandmark=Indo-Saracenic Palace & Marina\nAirportName=Chennai Int'l Airport\nAirportCode=MAA\nPoliceName=Chennai Police\nHospitalName=Apollo Hospital Greams\nRadioStation=CHENNAI FM 98.9 · KUTHUTALK\nWaterLabel=Bay of Bengal\nWaterMapColor=#113747\nGroundMapColor=#211f1b\nAccentHex=#f472b6\nTrafficDensityScale=1.10\nRainWetnessScale=0.95\nFogDensityScale=1.00\n`,
  },
  'city-thiruvananthapuram': {
    'city_thiruvananthapuram.ini': `[City]\nCityId=thiruvananthapuram\nEnabled=true\nName=Thiruvananthapuram\nSubtitle=MG Road to Kovalam Lighthouse Coast\nLandmark=Sacred Pond & Golden Gopuram\nAirportName=Trivandrum Int'l Airport\nAirportCode=TRV\nPoliceName=Kerala Police\nHospitalName=KIMS Health Trivandrum\nRadioStation=TRIVANDRUM FM 92.7 · MALAYALAM CLASSICS\nWaterLabel=Arabian Sea · Kovalam\nWaterMapColor=#0f3834\nGroundMapColor=#162418\nAccentHex=#2dd4bf\nTrafficDensityScale=0.85\nRainWetnessScale=1.15\nFogDensityScale=1.05\n`,
  },
  'monsoon-retexture-4k': {
    'monsoon_graphics.ini': `[GLOBAL]\nUseEffect=true\n\n[ENVIRONMENT]\nRainWetness=0.82\nStreetLampIntensity=1.35\nSkyWarmth=1.18\nReflectionSharpness=0.90\n\n[PERFORMANCE]\nAnisotropicFiltering=16\nShadowCascades=3\n`,
  },
  'indian-traffic-ai': {
    'indian_traffic.ini': `[Traffic]\nGlobalDensity=1.25\nRushHourMultiplier=1.45\nAutoRickshawWeight=32\nScooterWeight=28\nClassicSedanWeight=18\nSportsCoupeWeight=6\nHornFrequencyMs=4200\n\n[Zones]\nMarineDrive=0.95\nMarketAlley=1.60\nSeaBridge=0.75\n`,
  },
  'street-radio-mix': {
    'mumbai_radio.cfg': `[RadioStations]\nStation1=MarineDriveFM\nStation2=MonsoonIndie\nStation3=MidnightBass\nDefaultVolume=0.85\n`,
  },
};

function readCatalog(): CatalogState {
  ensureDirectories();
  if (!fs.existsSync(CATALOG_PATH)) {
    const seeded: CatalogState = structuredClone(DEFAULT_CATALOG);
    for (const mod of seeded.mods) {
      const modDir = resolveSafePath(MODS_LIBRARY_DIR, mod.id);
      fs.mkdirSync(modDir, { recursive: true });
      const filesMap = DEFAULT_MOD_FILE_CONTENTS[mod.id] ?? {};
      mod.sourceFiles = [];
      for (const [fileName, content] of Object.entries(filesMap)) {
        const srcPath = resolveSafePath(modDir, fileName);
        fs.writeFileSync(srcPath, content, 'utf8');
        const buf = Buffer.from(content, 'utf8');
        mod.sourceFiles.push({
          fileName,
          sizeBytes: buf.length,
          checksum: sha256Short(buf),
        });
        if (mod.enabled) {
          const destPath = resolveSafePath(GAME_FILES_DIR, mod.targetFolder, fileName);
          fs.writeFileSync(destPath, content, 'utf8');
        }
      }
    }
    for (const f of seeded.gameFiles) {
      f.checksum = sha256Short(f.content);
      f.sizeLabel = formatBytes(Buffer.byteLength(f.content, 'utf8'));
      const filePath = resolveSafePath(GAME_FILES_DIR, f.folder, f.fileName);
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, f.content, 'utf8');
      }
    }
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }

  const parsed = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8')) as CatalogState;
  ensureMissingFilesOnDisk(parsed);
  return parsed;
}

function ensureMissingFilesOnDisk(catalog: CatalogState) {
  let updated = false;
  for (const mod of catalog.mods) {
    const defaultFiles = DEFAULT_MOD_FILE_CONTENTS[mod.id];
    if (!defaultFiles) continue;
    const modDir = resolveSafePath(MODS_LIBRARY_DIR, mod.id);
    fs.mkdirSync(modDir, { recursive: true });
    for (const [fileName, content] of Object.entries(defaultFiles)) {
      const srcPath = resolveSafePath(modDir, fileName);
      if (!fs.existsSync(srcPath)) {
        fs.writeFileSync(srcPath, content, 'utf8');
        updated = true;
      }
      if (!Array.isArray(mod.sourceFiles)) mod.sourceFiles = [];
      if (!mod.sourceFiles.some((sf) => sf.fileName === fileName)) {
        const buf = fs.readFileSync(srcPath);
        mod.sourceFiles.push({
          fileName,
          sizeBytes: buf.length,
          checksum: sha256Short(buf),
        });
        updated = true;
      }
      if (mod.enabled) {
        const targetFolder = ALLOWED_FOLDERS.has(mod.targetFolder) ? mod.targetFolder : 'mods';
        const destPath = resolveSafePath(GAME_FILES_DIR, targetFolder, fileName);
        if (!fs.existsSync(destPath)) {
          fs.copyFileSync(srcPath, destPath);
          updated = true;
        }
        const rel = `${targetFolder}/${fileName}`;
        if (!Array.isArray(mod.deployedFiles)) mod.deployedFiles = [];
        if (!mod.deployedFiles.includes(rel)) {
          mod.deployedFiles.push(rel);
          updated = true;
        }
        if (!catalog.gameFiles.some((gf) => gf.folder === targetFolder && gf.fileName === fileName)) {
          syncFileRecordFromDisk(catalog, targetFolder as FileFolder, fileName, mod.id);
          updated = true;
        }
      }
    }
  }
  for (const f of catalog.gameFiles) {
    if (!ALLOWED_FOLDERS.has(f.folder) || !isValidSafeFileName(f.fileName)) continue;
    if (!f.content || f.content.startsWith('[Binary asset:')) continue;
    const filePath = resolveSafePath(GAME_FILES_DIR, f.folder, f.fileName);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, f.content, 'utf8');
      updated = true;
    }
  }
  if (updated) {
    writeCatalog(catalog);
  }
}

function writeCatalog(catalog: CatalogState) {
  ensureDirectories();
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');
}

function getStoredAdminAuth(): StoredAdminAuth | null {
  if (!fs.existsSync(ADMIN_AUTH_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(ADMIN_AUTH_PATH, 'utf8')) as StoredAdminAuth;
  } catch {
    return null;
  }
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getAuthMode() {
  const envConfigured = getEnvAdminPasscode().length > 0;
  const claimed = getStoredAdminAuth() !== null;
  return {
    envConfigured,
    claimed,
    setupRequired: !envConfigured && !claimed,
  };
}

function syncFileRecordFromDisk(catalog: CatalogState, folder: FileFolder, fileName: string, deployedByModId?: string) {
  const targetPath = resolveSafePath(GAME_FILES_DIR, folder, fileName);
  const raw = fs.readFileSync(targetPath);
  const checksum = sha256Short(raw);
  const sizeLabel = formatBytes(raw.length);
  const fileType = detectFileTypeFromName(fileName);
  const isText = fileType !== 'archive';
  const content = isText ? raw.toString('utf8').slice(0, MAX_TEXT_CONTENT_CHARS) : `[Binary asset: ${fileName} (${sizeLabel})]`;
  const id = sanitizeIdentifier(`${folder}-${fileName.replace(/\./g, '-')}`) || `file-${Date.now()}`;

  const existing = catalog.gameFiles.find((f) => f.folder === folder && f.fileName === fileName);
  if (existing) {
    existing.sizeLabel = sizeLabel;
    existing.checksum = checksum;
    existing.content = content;
    existing.fileType = fileType;
    if (deployedByModId) existing.deployedByModId = deployedByModId;
  } else {
    catalog.gameFiles.push({
      id,
      fileName,
      folder,
      fileType,
      version: '1.0.0',
      sizeLabel,
      checksum,
      notes: deployedByModId ? `Deployed automatically from mod ${deployedByModId}.` : 'Managed game file.',
      downloadUrl: '',
      content,
      deployedByModId,
      ownerId: 'admin',
    });
  }
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const verified = verifySessionToken(token, SESSION_SECRET, revokedTokens);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired admin token.' });
    return;
  }
  next();
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || entry.resetAt <= now) return true;
  return entry.count < 10;
}

function recordLoginFailure(ip: string) {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginFailures.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailure(ip: string) {
  loginFailures.delete(ip);
}

// Initialize catalog & game files on boot
readCatalog();

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // Basic security headers (no X-Frame-Options because preview runs inside iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Auth Status & Session Endpoints ---
  app.get('/api/auth/status', (req, res) => {
    const mode = getAuthMode();
    const token = extractBearerToken(req);
    const session = token ? verifySessionToken(token, SESSION_SECRET, revokedTokens) : null;
    res.json({
      authenticated: Boolean(session),
      setupRequired: mode.setupRequired,
      envConfigured: mode.envConfigured,
      expiresAt: session?.exp ?? null,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const mode = getAuthMode();
    if (!mode.setupRequired) {
      res.status(403).json({ error: 'Admin password is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Choose a password between 8 and 128 characters.' });
      return;
    }
    const { hash, salt } = hashPasswordScrypt(password);
    const authRecord: StoredAdminAuth = {
      hash,
      salt,
      claimedAt: new Date().toISOString(),
    };
    ensureDirectories();
    fs.writeFileSync(ADMIN_AUTH_PATH, JSON.stringify(authRecord, null, 2), { encoding: 'utf8', mode: 0o600 });
    const { token, payload } = signSessionToken(SESSION_SECRET, 'admin');
    res.status(201).json({
      token,
      expiresAt: payload.exp,
      authenticated: true,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many failed attempts. Wait a few minutes and try again.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

    // Token-based login option
    if (rawToken) {
      const envPass = getEnvAdminPasscode();
      const verifiedSession = verifySessionToken(rawToken, SESSION_SECRET, revokedTokens);
      if (verifiedSession) {
        clearLoginFailure(clientIp);
        res.json({ token: rawToken, expiresAt: verifiedSession.exp, authenticated: true });
        return;
      }
      if (envPass && verifyPlainPasscodeTimingSafe(rawToken, envPass)) {
        clearLoginFailure(clientIp);
        const { token, payload } = signSessionToken(SESSION_SECRET, 'admin');
        res.json({ token, expiresAt: payload.exp, authenticated: true });
        return;
      }
      recordLoginFailure(clientIp);
      res.status(401).json({ error: 'Invalid admin token.' });
      return;
    }

    // Password-based login
    if (!password) {
      res.status(400).json({ error: 'Password or token is required.' });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    let ok = false;
    if (envPasscode) {
      // Configured env secret always overrides any claimed fallback hash
      ok = verifyPlainPasscodeTimingSafe(password, envPasscode);
    } else {
      const stored = getStoredAdminAuth();
      if (!stored) {
        res.status(403).json({ error: 'First-run admin password has not been set up yet.' });
        return;
      }
      ok = verifyPasswordScrypt(password, stored.hash, stored.salt);
    }

    if (!ok) {
      recordLoginFailure(clientIp);
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    clearLoginFailure(clientIp);
    const { token, payload } = signSessionToken(SESSION_SECRET, 'admin');
    res.json({ token, expiresAt: payload.exp, authenticated: true });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const verified = verifySessionToken(token, SESSION_SECRET, revokedTokens);
      if (verified) {
        revokedTokens.add(verified.jti);
      }
    }
    res.json({ authenticated: false });
  });

  // --- Public Catalog Read ---
  app.get('/api/catalog', (_req, res) => {
    const catalog = readCatalog();
    res.json({
      ...catalog,
      gameFilesRoot: 'game_data/game_files',
    });
  });

  // --- Public Read-Only Mod Feed (CORS enabled for external game client) ---
  app.use('/api/public', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/public/mods-manifest', (_req, res) => {
    const catalog = readCatalog();
    const enabledMods = [...catalog.mods]
      .filter((m) => m.enabled)
      .sort((a, b) => a.loadOrder - b.loadOrder)
      .map((mod) => {
        const files: {
          fileName: string;
          folder: string;
          sizeBytes: number;
          checksum: string;
          url: string;
        }[] = [];

        for (const rel of mod.deployedFiles ?? []) {
          const parts = rel.split('/');
          if (parts.length !== 2 || !ALLOWED_FOLDERS.has(parts[0]) || !isValidSafeFileName(parts[1])) {
            continue;
          }
          const [folder, fileName] = parts;
          try {
            const fullPath = resolveSafePath(GAME_FILES_DIR, folder, fileName);
            if (!fs.existsSync(fullPath)) continue;
            const buf = fs.readFileSync(fullPath);
            files.push({
              fileName,
              folder,
              sizeBytes: buf.length,
              checksum: sha256Short(buf),
              url: `/api/public/mods/${encodeURIComponent(mod.id)}/files/${encodeURIComponent(fileName)}`,
            });
          } catch {
            // Skip invalid paths
          }
        }

        return {
          id: mod.id,
          name: mod.name,
          category: mod.category,
          version: mod.version,
          author: mod.author,
          summary: mod.summary,
          targetFolder: mod.targetFolder,
          loadOrder: mod.loadOrder,
          files,
        };
      });

    const disabledModIds = catalog.mods.filter((m) => !m.enabled).map((m) => m.id);
    const cityAvailability: Record<
      string,
      { cityId: string; modId: string; name: string; enabled: boolean; fileLoaded: boolean; fileUrl: string | null }
    > = {};

    for (const mod of catalog.mods) {
      if (!mod.id.startsWith('city-')) continue;
      const cityId = mod.id.slice('city-'.length);
      const loadedMod = enabledMods.find((em) => em.id === mod.id);
      const firstFile = loadedMod?.files[0] ?? null;
      let iniDisabled = false;
      if (loadedMod && firstFile) {
        try {
          const fullPath = resolveSafePath(GAME_FILES_DIR, firstFile.folder, firstFile.fileName);
          const raw = fs.readFileSync(fullPath, 'utf8');
          if (/^\s*Enabled\s*=\s*(false|0|no)\s*$/im.test(raw)) {
            iniDisabled = true;
          }
        } catch {
          iniDisabled = true;
        }
      }
      const gameClosed = Boolean(catalog.config.gameClosed);
      const fileLoaded = Boolean(!gameClosed && loadedMod && firstFile && !iniDisabled);
      cityAvailability[cityId] = {
        cityId,
        modId: mod.id,
        name: mod.name,
        enabled: !gameClosed && mod.enabled && !iniDisabled,
        fileLoaded,
        fileUrl: fileLoaded && firstFile ? firstFile.url : null,
      };
    }

    const gameClosed = Boolean(catalog.config.gameClosed);
    const gameClosedMessage = gameClosed
      ? catalog.config.gameClosedMessage || 'The game has been closed by the administrator.'
      : '';

    res.json({
      schemaVersion: 1,
      launcher: catalog.config.title,
      buildVersion: catalog.config.buildVersion,
      generatedAt: new Date().toISOString(),
      gameFilesRoot: 'game_data/game_files',
      gameClosed,
      gameClosedMessage,
      enabledCount: gameClosed ? 0 : enabledMods.length,
      disabledModIds,
      cityAvailability,
      mods: gameClosed ? [] : enabledMods,
    });
  });

  app.get('/api/public/mods/:id/files/:fileName', (req, res) => {
    const modId = req.params.id;
    const fileName = req.params.fileName;
    if (!SAFE_ID_REGEX.test(modId) || !isValidSafeFileName(fileName) || !hasAllowedModExtension(fileName)) {
      res.status(400).json({ error: 'Invalid mod or file identifier.' });
      return;
    }

    const catalog = readCatalog();
    if (catalog.config.gameClosed) {
      res.status(503).json({
        error: catalog.config.gameClosedMessage || 'Game is currently closed by the administrator.',
        gameClosed: true,
        enabled: false,
      });
      return;
    }
    const matchedAny = catalog.mods.find((m) => m.id === modId);
    if (!matchedAny) {
      res.status(404).json({ error: 'Mod is not loaded or does not exist.', modId, enabled: false });
      return;
    }
    if (!matchedAny.enabled) {
      res.status(404).json({ error: `Mod '${matchedAny.name}' is disabled and not loaded.`, modId, enabled: false });
      return;
    }
    const mod = matchedAny;

    const matchingRel = (mod.deployedFiles ?? []).find((rel) => {
      const parts = rel.split('/');
      return parts.length === 2 && ALLOWED_FOLDERS.has(parts[0]) && parts[1] === fileName;
    });
    if (!matchingRel) {
      res.status(404).json({ error: 'Deployed file not found for this mod.', modId, enabled: true });
      return;
    }

    const [folder] = matchingRel.split('/');
    let fullPath: string;
    try {
      fullPath = resolveSafePath(GAME_FILES_DIR, folder, fileName);
    } catch {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'File missing on disk.' });
      return;
    }

    const ext = path.extname(fileName).toLowerCase();
    const isText = ['.ini', '.json', '.xml', '.meta', '.cfg', '.txt', '.lua'].includes(ext);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', isText ? 'text/plain; charset=utf-8' : 'application/octet-stream');
    if (!isText) {
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    }
    res.sendFile(fullPath);
  });

  app.get('/api/public/game-files', (_req, res) => {
    const catalog = readCatalog();
    res.json({
      schemaVersion: 1,
      buildVersion: catalog.config.buildVersion,
      gameFilesRoot: 'game_data/game_files',
      files: catalog.gameFiles.map((f) => ({
        id: f.id,
        fileName: f.fileName,
        folder: f.folder,
        fileType: f.fileType,
        version: f.version,
        sizeLabel: f.sizeLabel,
        checksum: f.checksum,
        deployedByModId: f.deployedByModId ?? null,
      })),
    });
  });

  // --- Game Bridge Status Probe (derives URL strictly from persisted play link) ---
  app.get('/api/game-bridge/probe', async (_req, res) => {
    const catalog = readCatalog();
    const playLink = catalog.links.find((l) => l.slug === catalog.config.primaryLaunchSlug) ?? catalog.links[0];
    const safeGameUrl = playLink ? isPublicExternalUrl(playLink.url) : null;
    const checkedAt = new Date().toISOString();

    if (!safeGameUrl) {
      res.json({
        gameUrl: playLink?.url ?? '',
        gameReachable: false,
        gameHttpStatus: null,
        modsEndpointUrl: '',
        modsEndpointStatus: null,
        modApiReady: false,
        checkedAt,
        manifestPath: '/api/public/mods-manifest',
        message: 'No public external game URL is configured for the play destination.',
      });
      return;
    }

    const origin = new URL(safeGameUrl).origin;
    const modsEndpointUrl = `${origin}/api/mods`;

    let gameReachable = false;
    let gameHttpStatus: number | null = null;
    let modsEndpointStatus: number | null = null;
    let modApiReady = false;
    let gameSyncStatus: 'synced' | 'offline' | 'unknown' | null = null;
    let reportedLauncherUrl: string | null = null;
    let reportedModCount: number | null = null;
    let reportedError: string | null = null;

    try {
      const gameRes = await fetch(safeGameUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
      });
      gameHttpStatus = gameRes.status;
      gameReachable = gameRes.status >= 200 && gameRes.status < 400;
      gameRes.body?.cancel().catch(() => {});
    } catch {
      gameReachable = false;
    }

    if (gameReachable) {
      try {
        const modsRes = await fetch(modsEndpointUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(5000),
        });
        modsEndpointStatus = modsRes.status;
        const ctype = (modsRes.headers.get('content-type') ?? '').toLowerCase();
        if (modsRes.ok && ctype.includes('application/json')) {
          modApiReady = true;
          const payload = (await modsRes.json().catch(() => null)) as {
            status?: unknown;
            launcherUrl?: unknown;
            serverConfiguredUrl?: unknown;
            count?: unknown;
            error?: unknown;
          } | null;
          if (payload && typeof payload === 'object') {
            const rawStatus = typeof payload.status === 'string' ? payload.status.toLowerCase() : '';
            if (rawStatus === 'offline' || rawStatus === 'error' || rawStatus === 'disconnected') {
              gameSyncStatus = 'offline';
            } else if (rawStatus === 'online' || rawStatus === 'synced' || rawStatus === 'ok' || rawStatus === 'connected') {
              gameSyncStatus = 'synced';
            } else {
              gameSyncStatus = 'unknown';
            }
            if (typeof payload.launcherUrl === 'string' && payload.launcherUrl.trim()) {
              reportedLauncherUrl = payload.launcherUrl.trim();
            } else if (typeof payload.serverConfiguredUrl === 'string' && payload.serverConfiguredUrl.trim()) {
              reportedLauncherUrl = payload.serverConfiguredUrl.trim();
            }
            if (typeof payload.count === 'number' && Number.isFinite(payload.count)) {
              reportedModCount = payload.count;
            }
            if (typeof payload.error === 'string' && payload.error.trim()) {
              reportedError = payload.error.trim();
            }
          }
        } else {
          modsRes.body?.cancel().catch(() => {});
        }
      } catch {
        modsEndpointStatus = null;
        modApiReady = false;
      }
    }

    let message: string;
    if (!gameReachable) {
      message = `Could not reach ${origin}. Check that the game URL is online.`;
    } else if (modApiReady && gameSyncStatus === 'synced') {
      message = `Connected: ${origin} synced ${reportedModCount ?? 0} mod(s) from ${reportedLauncherUrl ?? 'this launcher'}.`;
    } else if (modApiReady && gameSyncStatus === 'offline') {
      const targetNote = reportedLauncherUrl ? ` It is currently trying to reach ${reportedLauncherUrl}.` : '';
      message = `Bharat I's /api/mods endpoint is live, but reports the launcher is offline.${targetNote} Publish Bharat Launcher and make sure Bharat I uses the exact published URL (with no extra characters).`;
    } else if (modApiReady) {
      message = `Game is online and exposes a JSON mod endpoint at /api/mods.`;
    } else if (modsEndpointStatus === 404) {
      message = `${origin} is online (HTTP ${gameHttpStatus}), but does not expose a mod receiver at /api/mods yet (HTTP 404). Add the snippet below inside Bharat I so it pulls mods from this launcher.`;
    } else {
      message = `${origin} is online (HTTP ${gameHttpStatus}), but no JSON mod API was detected at /api/mods (status ${modsEndpointStatus ?? 'no response'}).`;
    }

    res.json({
      gameUrl: safeGameUrl,
      gameReachable,
      gameHttpStatus,
      modsEndpointUrl,
      modsEndpointStatus,
      modApiReady,
      gameSyncStatus,
      reportedLauncherUrl,
      reportedModCount,
      reportedError,
      checkedAt,
      manifestPath: '/api/public/mods-manifest',
      message,
    });
  });

  // --- Mod Manager: Scan, Upload, Toggle Deploy, Update, Delete (Admin Only) ---
  app.post('/api/mods/scan', requireAdmin, (_req, res) => {
    const catalog = readCatalog();
    ensureDirectories();

    const discovered: string[] = [];
    const conflicts: string[] = [];
    const deployedOwnerMap = new Map<string, string>();

    for (const mod of catalog.mods) {
      if (mod.enabled) {
        for (const rel of mod.deployedFiles) {
          if (deployedOwnerMap.has(rel)) {
            conflicts.push(`${rel} (${deployedOwnerMap.get(rel)} vs ${mod.id})`);
          } else {
            deployedOwnerMap.set(rel, mod.id);
          }
        }
      }
    }

    const entries = fs.readdirSync(MODS_LIBRARY_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const modId = entry.name;
      if (!SAFE_ID_REGEX.test(modId)) continue;
      const modDir = resolveSafePath(MODS_LIBRARY_DIR, modId);
      const filesInDir = fs
        .readdirSync(modDir, { withFileTypes: true })
        .filter((f) => f.isFile() && isValidSafeFileName(f.name) && hasAllowedModExtension(f.name));

      if (filesInDir.length === 0) continue;

      const scannedFiles = filesInDir.map((f) => {
        const filePath = resolveSafePath(modDir, f.name);
        const buf = fs.readFileSync(filePath);
        return {
          fileName: f.name,
          sizeBytes: buf.length,
          checksum: sha256Short(buf),
        };
      });

      const existing = catalog.mods.find((m) => m.id === modId);
      if (existing) {
        existing.sourceFiles = scannedFiles;
        const totalBytes = scannedFiles.reduce((acc, f) => acc + f.sizeBytes, 0);
        if (totalBytes > 0 && !existing.size.includes('GB') && !existing.size.includes('MB')) {
          existing.size = formatBytes(totalBytes);
        }
      } else {
        const totalBytes = scannedFiles.reduce((acc, f) => acc + f.sizeBytes, 0);
        const firstFile = scannedFiles[0].fileName;
        catalog.mods.push({
          id: modId,
          name: modId
            .split(/[-_]+/)
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(' '),
          category: firstFile.endsWith('.meta') ? 'Vehicles' : firstFile.endsWith('.ini') ? 'Scripts' : 'Textures',
          version: '1.0.0',
          author: 'LocalScan',
          size: formatBytes(totalBytes),
          summary: `Discovered ${scannedFiles.length} custom file(s) inside mods_library/${modId}/ during launcher scan.`,
          installPath: `mods/${firstFile}`,
          targetFolder: 'mods',
          downloadUrl: '',
          imageUrl: '',
          enabled: false,
          loadOrder: Math.min(999, catalog.mods.length * 10 + 60),
          sourceFiles: scannedFiles,
          deployedFiles: [],
          ownerId: 'admin',
        });
        discovered.push(modId);
      }
    }

    writeCatalog(catalog);
    res.json({
      scannedAt: new Date().toISOString(),
      totalMods: catalog.mods.length,
      newlyDiscovered: discovered,
      conflicts,
      catalog,
    });
  });

  app.post('/api/mods/upload', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category : 'Scripts';
    const version = typeof body.version === 'string' ? body.version.trim() : '1.0.0';
    const author = typeof body.author === 'string' ? body.author.trim() : 'Admin';
    const summary = typeof body.summary === 'string' ? body.summary.trim() : 'Custom uploaded mod package.';
    const targetFolder = typeof body.targetFolder === 'string' ? body.targetFolder : 'mods';
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64 : '';
    const autoDeploy = Boolean(body.autoDeploy);

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Mod name must be 2–80 characters.' });
      return;
    }
    if (!['Vehicles', 'Maps', 'Textures', 'Scripts', 'Audio'].includes(category)) {
      res.status(400).json({ error: 'Invalid mod category.' });
      return;
    }
    if (!ALLOWED_FOLDERS.has(targetFolder)) {
      res.status(400).json({ error: 'Invalid target game folder.' });
      return;
    }
    if (!isValidSafeFileName(fileName) || !hasAllowedModExtension(fileName)) {
      res.status(400).json({
        error: 'Invalid filename. Use letters, numbers, dots, underscores, or hyphens (no spaces) with an allowed extension (.ini, .json, .xml, .meta, .cfg, .txt, .lua, .asi, .pak, .zip, .ydr, .ytd, .ymap).',
      });
      return;
    }

    const buffer = Buffer.from(contentBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Mod file must be between 1 byte and 2 MB.' });
      return;
    }

    const modId = sanitizeIdentifier(name) || `mod-${Date.now()}`;
    const modDir = resolveSafePath(MODS_LIBRARY_DIR, modId);
    fs.mkdirSync(modDir, { recursive: true });
    const srcFilePath = resolveSafePath(modDir, fileName);
    fs.writeFileSync(srcFilePath, buffer);

    const catalog = readCatalog();
    const checksum = sha256Short(buffer);
    const deployedFiles: string[] = [];

    if (autoDeploy) {
      const deployPath = resolveSafePath(GAME_FILES_DIR, targetFolder, fileName);
      fs.writeFileSync(deployPath, buffer);
      deployedFiles.push(`${targetFolder}/${fileName}`);
      syncFileRecordFromDisk(catalog, targetFolder as FileFolder, fileName, modId);
    }

    const existing = catalog.mods.find((m) => m.id === modId);
    const entry: ServerModEntry = {
      id: modId,
      name,
      category: category as ModCategory,
      version: version.slice(0, 24) || '1.0.0',
      author: author.slice(0, 60) || 'Admin',
      size: formatBytes(buffer.length),
      summary: summary.slice(0, 400),
      installPath: `${targetFolder}/${fileName}`,
      targetFolder: targetFolder as FileFolder,
      downloadUrl: '',
      imageUrl: existing?.imageUrl ?? '',
      enabled: autoDeploy,
      loadOrder: existing?.loadOrder ?? Math.min(999, catalog.mods.length * 10 + 60),
      sourceFiles: [{ fileName, sizeBytes: buffer.length, checksum }],
      deployedFiles,
      ownerId: 'admin',
    };

    if (existing) {
      Object.assign(existing, entry);
    } else {
      catalog.mods.push(entry);
    }

    writeCatalog(catalog);
    res.status(201).json({ mod: entry, catalog });
  });

  app.post('/api/mods/:id/toggle', requireAdmin, (req, res) => {
    const modId = req.params.id;
    if (!SAFE_ID_REGEX.test(modId)) {
      res.status(400).json({ error: 'Invalid mod ID.' });
      return;
    }

    const catalog = readCatalog();
    const mod = catalog.mods.find((m) => m.id === modId);
    if (!mod) {
      res.status(404).json({ error: 'Mod not found.' });
      return;
    }

    const nextEnabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !mod.enabled;
    const modDir = resolveSafePath(MODS_LIBRARY_DIR, mod.id);

    if (nextEnabled) {
      const deployed: string[] = [];
      if (fs.existsSync(modDir)) {
        const filesInDir = fs
          .readdirSync(modDir, { withFileTypes: true })
          .filter((f) => f.isFile() && isValidSafeFileName(f.name) && hasAllowedModExtension(f.name));
        for (const f of filesInDir) {
          const srcPath = resolveSafePath(modDir, f.name);
          const targetFolder = ALLOWED_FOLDERS.has(mod.targetFolder) ? mod.targetFolder : 'mods';
          const destPath = resolveSafePath(GAME_FILES_DIR, targetFolder, f.name);
          fs.copyFileSync(srcPath, destPath);
          deployed.push(`${targetFolder}/${f.name}`);
          syncFileRecordFromDisk(catalog, targetFolder as FileFolder, f.name, mod.id);
        }
      }
      if (deployed.length === 0) {
        res.status(400).json({
          error: `No deployable mod files found in mods_library/${mod.id}/. Upload a mod file first.`,
        });
        return;
      }
      mod.deployedFiles = deployed;
      mod.enabled = true;
    } else {
      for (const rel of mod.deployedFiles) {
        const parts = rel.split('/');
        if (parts.length === 2 && ALLOWED_FOLDERS.has(parts[0]) && isValidSafeFileName(parts[1])) {
          const destPath = resolveSafePath(GAME_FILES_DIR, parts[0], parts[1]);
          if (fs.existsSync(destPath)) {
            fs.unlinkSync(destPath);
          }
          catalog.gameFiles = catalog.gameFiles.filter(
            (gf) => !(gf.folder === parts[0] && gf.fileName === parts[1] && gf.deployedByModId === mod.id)
          );
        }
      }
      mod.deployedFiles = [];
      mod.enabled = false;
    }

    writeCatalog(catalog);
    res.json({ mod, catalog });
  });

  app.put('/api/mods/:id', requireAdmin, (req, res) => {
    const modId = req.params.id;
    if (!SAFE_ID_REGEX.test(modId)) {
      res.status(400).json({ error: 'Invalid mod ID.' });
      return;
    }
    const body = req.body ?? {};
    const catalog = readCatalog();
    const existing = catalog.mods.find((m) => m.id === modId);
    const name = typeof body.name === 'string' ? body.name.trim() : existing?.name ?? '';
    const category = typeof body.category === 'string' ? body.category : existing?.category ?? 'Scripts';
    const downloadUrl = typeof body.downloadUrl === 'string' && body.downloadUrl.trim()
      ? normalizeHttpUrl(body.downloadUrl)
      : '';
    if (body.downloadUrl && body.downloadUrl.trim() && !downloadUrl) {
      res.status(400).json({ error: 'Download URL must be a valid http or https link.' });
      return;
    }
    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Mod name must be 2–80 characters.' });
      return;
    }
    const targetFolder = ALLOWED_FOLDERS.has(body.targetFolder)
      ? (body.targetFolder as FileFolder)
      : existing?.targetFolder ?? 'mods';

    const updated: ServerModEntry = {
      id: modId,
      name,
      category: ['Vehicles', 'Maps', 'Textures', 'Scripts', 'Audio'].includes(category)
        ? (category as ModCategory)
        : 'Scripts',
      version: typeof body.version === 'string' ? body.version.trim().slice(0, 24) : existing?.version ?? '1.0.0',
      author: typeof body.author === 'string' ? body.author.trim().slice(0, 60) : existing?.author ?? 'Admin',
      size: typeof body.size === 'string' ? body.size.trim().slice(0, 24) : existing?.size ?? '0 B',
      summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 400) : existing?.summary ?? '',
      installPath: typeof body.installPath === 'string' ? body.installPath.trim().slice(0, 160) : existing?.installPath ?? `${targetFolder}/${modId}`,
      targetFolder,
      downloadUrl: downloadUrl ?? '',
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl.trim().slice(0, 500) : existing?.imageUrl ?? '',
      enabled: typeof body.enabled === 'boolean' ? body.enabled : existing?.enabled ?? false,
      loadOrder: Number.isFinite(Number(body.loadOrder)) ? Math.max(0, Math.min(10000, Number(body.loadOrder))) : existing?.loadOrder ?? 50,
      sourceFiles: existing?.sourceFiles ?? [],
      deployedFiles: existing?.deployedFiles ?? [],
      ownerId: 'admin',
    };

    if (existing) {
      Object.assign(existing, updated);
    } else {
      catalog.mods.push(updated);
    }
    writeCatalog(catalog);
    res.json({ mod: updated, catalog });
  });

  app.delete('/api/mods/:id', requireAdmin, (req, res) => {
    const modId = req.params.id;
    if (!SAFE_ID_REGEX.test(modId)) {
      res.status(400).json({ error: 'Invalid mod ID.' });
      return;
    }
    const catalog = readCatalog();
    const mod = catalog.mods.find((m) => m.id === modId);
    if (!mod) {
      res.status(404).json({ error: 'Mod not found.' });
      return;
    }

    for (const rel of mod.deployedFiles) {
      const parts = rel.split('/');
      if (parts.length === 2 && ALLOWED_FOLDERS.has(parts[0]) && isValidSafeFileName(parts[1])) {
        const destPath = resolveSafePath(GAME_FILES_DIR, parts[0], parts[1]);
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
        catalog.gameFiles = catalog.gameFiles.filter(
          (gf) => !(gf.folder === parts[0] && gf.fileName === parts[1] && gf.deployedByModId === modId)
        );
      }
    }

    const modDir = resolveSafePath(MODS_LIBRARY_DIR, modId);
    if (fs.existsSync(modDir)) {
      fs.rmSync(modDir, { recursive: true, force: true });
    }

    catalog.mods = catalog.mods.filter((m) => m.id !== modId);
    writeCatalog(catalog);
    res.json({ deleted: modId, catalog });
  });

  // --- Game Files CRUD (Admin Only for mutations, strictly confined) ---
  app.post('/api/files', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const folder = typeof body.folder === 'string' ? body.folder : 'config';
    const content = typeof body.content === 'string' ? body.content : '';
    const version = typeof body.version === 'string' ? body.version.trim().slice(0, 24) : '1.0.0';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';
    const downloadUrl = typeof body.downloadUrl === 'string' && body.downloadUrl.trim()
      ? normalizeHttpUrl(body.downloadUrl)
      : '';

    if (!isValidSafeFileName(fileName) || !hasAllowedModExtension(fileName)) {
      res.status(400).json({ error: 'Invalid or disallowed game file name.' });
      return;
    }
    if (!ALLOWED_FOLDERS.has(folder)) {
      res.status(400).json({ error: 'Invalid target folder.' });
      return;
    }
    if (content.length > MAX_TEXT_CONTENT_CHARS) {
      res.status(400).json({ error: 'File content exceeds 40,000 characters.' });
      return;
    }
    if (body.downloadUrl && body.downloadUrl.trim() && !downloadUrl) {
      res.status(400).json({ error: 'Mirror URL must be a valid http or https link.' });
      return;
    }

    const filePath = resolveSafePath(GAME_FILES_DIR, folder, fileName);
    fs.writeFileSync(filePath, content, 'utf8');
    const checksum = sha256Short(content);
    const sizeLabel = formatBytes(Buffer.byteLength(content, 'utf8'));
    const id = sanitizeIdentifier(`${folder}-${fileName.replace(/\./g, '-')}`) || `file-${Date.now()}`;

    const catalog = readCatalog();
    const entry: ServerFileEntry = {
      id,
      fileName,
      folder: folder as FileFolder,
      fileType: detectFileTypeFromName(fileName),
      version,
      sizeLabel,
      checksum,
      notes,
      downloadUrl: downloadUrl ?? '',
      content,
      ownerId: 'admin',
    };
    const existingIdx = catalog.gameFiles.findIndex((f) => f.id === id);
    if (existingIdx >= 0) {
      catalog.gameFiles[existingIdx] = entry;
    } else {
      catalog.gameFiles.push(entry);
    }
    writeCatalog(catalog);
    res.status(201).json({ file: entry, catalog });
  });

  app.put('/api/files/:id', requireAdmin, (req, res) => {
    const fileId = req.params.id;
    if (!SAFE_ID_REGEX.test(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }
    const catalog = readCatalog();
    const file = catalog.gameFiles.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'Game file not found.' });
      return;
    }
    const body = req.body ?? {};
    const content = typeof body.content === 'string' ? body.content : file.content;
    if (content.length > MAX_TEXT_CONTENT_CHARS) {
      res.status(400).json({ error: 'File content exceeds 40,000 characters.' });
      return;
    }
    const downloadUrl = typeof body.downloadUrl === 'string' && body.downloadUrl.trim()
      ? normalizeHttpUrl(body.downloadUrl)
      : '';
    if (body.downloadUrl && body.downloadUrl.trim() && !downloadUrl) {
      res.status(400).json({ error: 'Mirror URL must be a valid http or https link.' });
      return;
    }

    const filePath = resolveSafePath(GAME_FILES_DIR, file.folder, file.fileName);
    fs.writeFileSync(filePath, content, 'utf8');
    file.content = content;
    file.version = typeof body.version === 'string' ? body.version.trim().slice(0, 24) : file.version;
    file.notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : file.notes;
    file.checksum = typeof body.checksum === 'string' && body.checksum.trim()
      ? body.checksum.trim().slice(0, 64)
      : sha256Short(content);
    file.sizeLabel = formatBytes(Buffer.byteLength(content, 'utf8'));
    file.downloadUrl = downloadUrl ?? '';

    writeCatalog(catalog);
    res.json({ file, catalog });
  });

  app.delete('/api/files/:id', requireAdmin, (req, res) => {
    const fileId = req.params.id;
    if (!SAFE_ID_REGEX.test(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }
    const catalog = readCatalog();
    const file = catalog.gameFiles.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'Game file not found.' });
      return;
    }
    const filePath = resolveSafePath(GAME_FILES_DIR, file.folder, file.fileName);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    catalog.gameFiles = catalog.gameFiles.filter((f) => f.id !== fileId);
    writeCatalog(catalog);
    res.json({ deleted: fileId, catalog });
  });

  // --- Redirect Links CRUD (Admin Only) ---
  app.put('/api/links/:id', requireAdmin, (req, res) => {
    const linkId = req.params.id;
    if (!SAFE_ID_REGEX.test(linkId)) {
      res.status(400).json({ error: 'Invalid link ID.' });
      return;
    }
    const body = req.body ?? {};
    const slug = sanitizeIdentifier(typeof body.slug === 'string' ? body.slug : '');
    const label = typeof body.label === 'string' ? body.label.trim().slice(0, 64) : '';
    const category = typeof body.category === 'string' ? body.category : 'Mirror';
    const normalizedUrl = typeof body.url === 'string' ? normalizeHttpUrl(body.url) : null;
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 220) : '';
    const featured = Boolean(body.featured);

    if (!SAFE_SLUG_REGEX.test(slug)) {
      res.status(400).json({ error: 'Slug must be 2–48 lowercase letters, numbers, or hyphens.' });
      return;
    }
    if (label.length < 2) {
      res.status(400).json({ error: 'Label must be at least 2 characters.' });
      return;
    }
    if (!normalizedUrl) {
      res.status(400).json({ error: 'Destination URL must be a valid http(s) address.' });
      return;
    }

    const catalog = readCatalog();
    const entry: ServerLinkEntry = {
      id: linkId,
      slug,
      label,
      category: ['Launch', 'Download', 'Mirror', 'Community', 'Support'].includes(category)
        ? (category as LinkCategory)
        : 'Mirror',
      url: normalizedUrl,
      description,
      featured,
      ownerId: 'admin',
    };
    const idx = catalog.links.findIndex((l) => l.id === linkId);
    if (idx >= 0) {
      catalog.links[idx] = entry;
    } else {
      catalog.links.push(entry);
    }
    writeCatalog(catalog);
    res.json({ link: entry, catalog });
  });

  app.delete('/api/links/:id', requireAdmin, (req, res) => {
    const linkId = req.params.id;
    if (!SAFE_ID_REGEX.test(linkId)) {
      res.status(400).json({ error: 'Invalid link ID.' });
      return;
    }
    const catalog = readCatalog();
    catalog.links = catalog.links.filter((l) => l.id !== linkId);
    writeCatalog(catalog);
    res.json({ deleted: linkId, catalog });
  });

  // --- Launcher Config & Patch Notes (Admin Only) ---
  app.put('/api/config', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const catalog = readCatalog();
    const heroUrl = typeof body.heroImageUrl === 'string' ? body.heroImageUrl.trim() : catalog.config.heroImageUrl;
    const isSafeHero = heroUrl.startsWith('/src/assets/images/') || normalizeHttpUrl(heroUrl) !== null;
    if (!isSafeHero) {
      res.status(400).json({ error: 'Invalid hero image URL.' });
      return;
    }
    catalog.config = {
      id: 'main',
      title: typeof body.title === 'string' ? body.title.trim().slice(0, 80) : catalog.config.title,
      tagline: typeof body.tagline === 'string' ? body.tagline.trim().slice(0, 220) : catalog.config.tagline,
      buildVersion: typeof body.buildVersion === 'string' ? body.buildVersion.trim().slice(0, 32) : catalog.config.buildVersion,
      installSize: typeof body.installSize === 'string' ? body.installSize.trim().slice(0, 24) : catalog.config.installSize,
      heroImageUrl: heroUrl,
      primaryLaunchSlug: sanitizeIdentifier(typeof body.primaryLaunchSlug === 'string' ? body.primaryLaunchSlug : catalog.config.primaryLaunchSlug) || 'play',
      installerSlug: sanitizeIdentifier(typeof body.installerSlug === 'string' ? body.installerSlug : catalog.config.installerSlug) || 'download',
      announcement: typeof body.announcement === 'string' ? body.announcement.trim().slice(0, 280) : catalog.config.announcement,
      gameClosed: Boolean(catalog.config.gameClosed),
      gameClosedMessage: catalog.config.gameClosedMessage ?? '',
      updatedBy: 'admin',
    };
    writeCatalog(catalog);
    res.json({ config: catalog.config, catalog });
  });

  app.post('/api/game/status', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    if (typeof body.closed !== 'boolean') {
      res.status(400).json({ error: 'Field "closed" must be a boolean.' });
      return;
    }
    const closed = body.closed;
    const rawMsg = typeof body.message === 'string' ? body.message.trim().slice(0, 240) : '';
    const catalog = readCatalog();
    catalog.config.gameClosed = closed;
    catalog.config.gameClosedMessage = closed
      ? rawMsg || 'The game has been closed by the administrator.'
      : '';
    catalog.config.updatedBy = 'admin';
    writeCatalog(catalog);
    res.json({
      gameClosed: catalog.config.gameClosed,
      gameClosedMessage: catalog.config.gameClosedMessage,
      catalog,
    });
  });

  app.put('/api/notes/:id', requireAdmin, (req, res) => {
    const noteId = req.params.id;
    if (!SAFE_ID_REGEX.test(noteId)) {
      res.status(400).json({ error: 'Invalid patch note ID.' });
      return;
    }
    const body = req.body ?? {};
    const catalog = readCatalog();
    const entry: ServerPatchNote = {
      id: noteId,
      version: typeof body.version === 'string' ? body.version.trim().slice(0, 24) : '1.0.0',
      title: typeof body.title === 'string' ? body.title.trim().slice(0, 100) : 'Update',
      releaseDate: typeof body.releaseDate === 'string' ? body.releaseDate.trim().slice(0, 32) : 'December 2026',
      summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 500) : '',
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl.trim().slice(0, 500) : '',
      highlights: Array.isArray(body.highlights)
        ? body.highlights.filter((h: unknown): h is string => typeof h === 'string').slice(0, 10)
        : [],
      ownerId: 'admin',
    };
    const idx = catalog.patchNotes.findIndex((n) => n.id === noteId);
    if (idx >= 0) {
      catalog.patchNotes[idx] = entry;
    } else {
      catalog.patchNotes.unshift(entry);
    }
    writeCatalog(catalog);
    res.json({ note: entry, catalog });
  });

  app.delete('/api/notes/:id', requireAdmin, (req, res) => {
    const noteId = req.params.id;
    if (!SAFE_ID_REGEX.test(noteId)) {
      res.status(400).json({ error: 'Invalid patch note ID.' });
      return;
    }
    const catalog = readCatalog();
    catalog.patchNotes = catalog.patchNotes.filter((n) => n.id !== noteId);
    writeCatalog(catalog);
    res.json({ deleted: noteId, catalog });
  });

  // --- Vite Middleware (Dev) or Static Dist (Production) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bharat Launcher server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
