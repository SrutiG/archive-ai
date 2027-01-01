import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';
import { UserProvider, useUser } from './contexts/UserContext';
import Navigation from './components/Navigation';
import ServerData from './components/ServerData';
import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';
import WardrobePage from './pages/WardrobePage';
import OutfitsPage from './pages/OutfitsPage';
import CompareOutfitsPage from './pages/CompareOutfitsPage';
import ExplorePage from './pages/ExplorePage';

export type WardrobeColorOption =
  | 'black'
  | 'white'
  | 'gray'
  | 'charcoal'
  | 'slate'
  | 'silver'
  | 'navy'
  | 'blue'
  | 'teal'
  | 'turquoise'
  | 'cyan'
  | 'sky-blue'
  | 'indigo'
  | 'green'
  | 'emerald'
  | 'mint'
  | 'sage'
  | 'forest'
  | 'lime'
  | 'olive'
  | 'red'
  | 'crimson'
  | 'maroon'
  | 'rust'
  | 'terracotta'
  | 'burgundy'
  | 'pink'
  | 'magenta'
  | 'fuchsia'
  | 'rose'
  | 'coral'
  | 'salmon'
  | 'purple'
  | 'violet'
  | 'eggplant'
  | 'lilac'
  | 'lavender'
  | 'plum'
  | 'yellow'
  | 'gold'
  | 'mustard'
  | 'amber'
  | 'orange'
  | 'peach'
  | 'apricot'
  | 'brown'
  | 'chocolate'
  | 'caramel'
  | 'coffee'
  | 'taupe'
  | 'tan'
  | 'beige'
  | 'cream'
  | 'ivory'
  | 'ecru'
  | 'camel'
  | 'khaki'
  | 'metallic'
  | 'multicolor'
  | 'other';

export type WardrobeFabricOption =
  | 'cotton'
  | 'canvas'
  | 'linen'
  | 'silk'
  | 'wool'
  | 'cashmere'
  | 'denim'
  | 'leather'
  | 'suede'
  | 'knit'
  | 'synthetic'
  | 'chiffon'
  | 'satin'
  | 'velvet'
  | 'lace'
  | 'modal'
  | 'rayon'
  | 'tencel'
  | 'nylon'
  | 'polyester'
  | 'cupro'
  | 'acetate'
  | 'acrylic'
  | 'faux-leather'
  | 'patent-leather'
  | 'shearling'
  | 'fleece'
  | 'faux-fur'
  | 'metal'
  | 'silver'
  | 'gold'
  | 'silver-plated'
  | 'gold-plated'
  | 'platinum'
  | 'titanium'
  | 'stainless-steel'
  | 'brass'
  | 'cord'
  | 'string'
  | 'beads'
  | 'stone'
  | 'gemstone'
  | 'diamond'
  | 'crystal'
  | 'pearl'
  | 'shell'
  | 'enamel'
  | 'glass'
  | 'resin'
  | 'wood'
  | 'ceramic'
  | 'plastic'
  | 'rubber'
  | 'straw'
  | 'other';

export type WardrobePatternOption =
  | 'solid'
  | 'striped'
  | 'plaid'
  | 'check'
  | 'floral'
  | 'animal'
  | 'polka-dot'
  | 'geometric'
  | 'graphic'
  | 'abstract'
  | 'textured'
  | 'other';

export type WardrobeSilhouetteOption =
  | 'a-line'
  | 'column'
  | 'fit-and-flare'
  | 'cocoon'
  | 'trapeze'
  | 'bodycon'
  | 'wide-leg'
  | 'straight-leg'
  | 'flared-leg'
  | 'bootcut'
  | 'tapered-leg'
  | 'skinny-leg'
  | 'barrel-leg'
  | 'high-rise'
  | 'mid-rise'
  | 'low-rise'
  | 'cropped'
  | 'hip-length'
  | 'mid-thigh'
  | 'waist-length'
  | 'knee-length'
  | 'long'
  | 'ankle-length'
  | 'full-length'
  | 'capri'
  | '7/8-length'
  | '3/4-length'
  | 'mini'
  | 'midi'
  | 'maxi'
  | 'tea-length'
  | 'floor-length'
  | 'long-sleeve'
  | 'short-sleeve'
  | 'cap-sleeve'
  | '3/4-sleeve'
  | 'sleeveless'
  | 'spaghetti-strap'
  | 'thick-strap'
  | 'racerback'
  | 'one-shoulder'
  | 'strapless'
  | 'peplum'
  | 'asymmetrical-hem'
  | 'v-neck'
  | 'boat-neck'
  | 'mock-neck'
  | 'turtleneck'
  | 'crew-neck'
  | 'scoop-neck'
  | 'scoop'
  | 'square-neck'
  | 'sweetheart'
  | 'off-the-shoulder'
  | 'halter-neck'
  | 'cowl-neck'
  | 'hooded'
  | 'collared'
  | 'collarless'
  | 'lapel'
  | 'flat-heel'
  | 'low-heel'
  | 'mid-heel'
  | 'high-heel'
  | 'platform'
  | 'mid-calf'
  | 'knee-high'
  | 'over-the-knee'
  | 'other';

export type WardrobeFitOption =
  | 'second-skin'
  | 'slim'
  | 'regular'
  | 'relaxed'
  | 'oversized'
  | 'tailored'
  | 'other';

export type WardrobeFormalityOption =
  | 'casual'
  | 'smart-casual'
  | 'business-casual'
  | 'business-formal'
  | 'evening'
  | 'formal'
  | 'athleisure'
  | 'other';

export type WardrobeStyleTagOption =
  | 'minimalist'
  | 'classic'
  | 'modern'
  | 'trendy'
  | 'edgy'
  | 'boho'
  | 'preppy'
  | 'athleisure'
  | 'streetwear'
  | 'romantic'
  | 'feminine'
  | 'masculine'
  | 'androgynous'
  | 'workwear'
  | 'vintage'
  | 'sporty'
  | 'heritage'
  | 'other';

export type WardrobeSeasonOption = 'spring' | 'summer' | 'fall' | 'winter' | 'all-season';

export type WardrobeOccasionOption =
  | 'work'
  | 'weekend'
  | 'date'
  | 'family'
  | 'travel'
  | 'party'
  | 'formal-event'
  | 'outdoor'
  | 'athletic'
  | 'lounging'
  | 'wedding'
  | 'other';

export interface WardrobeItem {
  id: string;
  title: string;
  imageUrl: string;
  /** The shop's page for this item. */
  productUrl?: string;
  category: string;
  subCategory?: string;
  brand?: string;
  description?: string;
  silhouettes?: WardrobeSilhouetteOption[];
  colors?: WardrobeColorOption[];
  fabrics?: WardrobeFabricOption[];
  /** A guess to confirm. Empty when there is nothing to ask. */
  likelyFabrics?: WardrobeFabricOption[];
  pattern?: WardrobePatternOption;
  silhouette?: WardrobeSilhouetteOption;
  fit?: WardrobeFitOption;
  warmth?: 'lightweight' | 'medium' | 'warm';
  sheerness?: 'opaque' | 'semi-sheer' | 'sheer';
  /** Whether it goes over or under other pieces. Coats go on top anyway, so they do not count. */
  layering?: 'over' | 'under' | 'both' | 'alone';
  comfort?: 'all-day' | 'few-hours' | 'few-minutes';
  /** What bothers the user about wearing it. Can end with something they typed. */
  discomforts?: string[];
  wearableWhen?: 'layer-under' | 'little-walking' | 'special-occasion' | 'asked-for';
  formalities?: WardrobeFormalityOption[];
  styleTags?: WardrobeStyleTagOption[];
  seasons?: WardrobeSeasonOption[];
  occasions?: WardrobeOccasionOption[];
  careNotes?: string;
  measurements?: {
    size?: string;
    waist?: number;
    inseam?: number;
    chest?: number;
    length?: number;
    shoeSize?: string;
    [key: string]: string | number | undefined;
  };
  createdAt: string;
}

export interface UserProfile {
  height?: number;
  weight?: number;
  heightUnit?: 'inches' | 'cm';
  weightUnit?: 'lbs' | 'kg';
  /** One of BODY_SHAPES, or something they typed. */
  bodyShape?: string;
  stylePreferences?: string;
  brands?: string[]; // Array of favorite brands
  usualBoldness?: string;
  /** Which clothes the user shops for. */
  shopSection?: string;
  favoriteStyles?: string[];
  preferredFit?: string;
  favoriteColors?: string[];
  comfortNeeds?: string[];
  /** Whether the user runs hot or cold. */
  bodyTemperature?: string;
  waist?: number;
  chest?: number;
  hips?: number;
  inseam?: number;
  shoeSize?: string;
  /** For the weather. */
  city?: string;
  measurementsUnit?: 'inches' | 'cm';
  // Appearance details (optional, helps with outfit generation)
  hairColor?: string;
  hairTexture?: string;
  hairLength?: string;
  hairTime?: string;
  /** Any of HAIR_NOTES, and something they typed. */
  hairNotes?: string[];
  /** Who wears the outfits in pictures. The mannequin that looks like them when it is empty. */
  visualizeOn?: 'plain-mannequin' | 'mannequin' | 'me';
  skinColor?: string;
  skinUndertone?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const ProtectedRoutes: React.FC<{ currentUser: ReturnType<typeof useUser>['currentUser'] }> = ({ currentUser }) => {
  const isAuthenticated = Boolean(currentUser);

  return (
    <div className="App">
      {isAuthenticated && <Navigation />}

      <main className="App-main">
        <Routes>
          <Route
            path="/"
            element={
              isAuthenticated ? <WardrobePage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
          <Route
            path="/profile"
            element={
              isAuthenticated ? <ProfilePage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
          <Route
            path="/wardrobe"
            element={
              isAuthenticated ? <WardrobePage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
          <Route
            path="/outfits"
            element={
              isAuthenticated ? <OutfitsPage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
          <Route
            path="/outfits/compare"
            element={
              isAuthenticated ? <CompareOutfitsPage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
          <Route
            path="/explore"
            element={
              isAuthenticated ? <ExplorePage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
          <Route
            path="*"
            element={
              isAuthenticated ? <WardrobePage apiUrl={API_BASE_URL} /> : <LoginPage />
            }
          />
        </Routes>
      </main>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { currentUser, isLoading, isResettingPassword } = useUser();

  if (isLoading) {
    return (
      <div className="App-loading">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  return (
    <Router>
      {/* A reset link signs the person in, but they still have to choose the new password. */}
      <ServerData key={currentUser?.id}>
        <ProtectedRoutes currentUser={isResettingPassword ? null : currentUser} />
      </ServerData>
    </Router>
  );
};

function App() {
  return (
    <UserProvider>
      <AppContent />
    </UserProvider>
  );
}

export default App;
