import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, ref } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyDZH76_8opaz7cGaKUf32LvEknuNPYwxeY",
  authDomain: "watch-movie-9fb72.firebaseapp.com",
  databaseURL: "https://watch-movie-9fb72-default-rtdb.firebaseio.com",
  projectId: "watch-movie-9fb72",
  storageBucket: "watch-movie-9fb72.firebasestorage.app",
  messagingSenderId: "655167365909",
  appId: "1:655167365909:web:06611a1aa39fd4e20f3f1c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

// Collection References
export const moviesRef = ref(db, 'movies');
export const serialsRef = ref(db, 'serials'); // Adding Serials Support
export const categoriesRef = ref(db, 'categories');
export const usersRef = ref(db, 'users');
export const subscriptionsRef = ref(db, 'subscriptions');
export const paymentRequestsRef = ref(db, 'paymentRequests');
export const settingsRef = ref(db, 'settings');
export const adminRef = ref(db, 'adminUsers');
export const adsRef = ref(db, 'settings/ads'); // Store inside whitelisted settings node
