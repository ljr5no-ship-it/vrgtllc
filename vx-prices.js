/* vx-prices.js - what each car takes to unlock. One table for the home page and the game, so they always agree.
   lvl: free once you reach it. coins: buy it earlier. */
window.VX_PRICE = {
  charger: { name: 'Dodge Charger R/T', lvl: 2, coins: 300 }, m3: { name: 'BMW M3 E92', lvl: 2, coins: 500 }, challenger: { name: 'Dodge Challenger', lvl: 2, coins: 700 },
  corvette: { name: 'Chevrolet Corvette C7', lvl: 3, coins: 1000 }, camaro: { name: 'Chevrolet Camaro ZL1', lvl: 3, coins: 1300 }, m4: { name: 'BMW M4 Competition', lvl: 4, coins: 1600 }, urus: { name: 'Lamborghini Urus', lvl: 4, coins: 2000 },
  gtr: { name: 'Nissan GT-R', lvl: 5, coins: 2400 }, f40: { name: 'Ferrari F40', lvl: 5, coins: 2800 }, c8: { name: 'Lamborghini Revuelto', lvl: 6, coins: 3500 }, gt: { name: 'Bugatti Chiron', lvl: 7, coins: 4500 }, pulse: { name: 'Koenigsegg Jesko', lvl: 8, coins: 5500 }
};
/** The accounts that have every ride. */
window.VX_VIP = ['kryzixs12', 'kryzixs', 'kvrgt'];
/** The next car to work towards, or null. */
window.VX_NEXT = (level, owned = [], name = '') => window.VX_VIP.includes(String(name).toLowerCase()) ? null : Object.entries(window.VX_PRICE).filter(([id, p]) => level < p.lvl && !owned.includes(id)).map(([, p]) => p).sort((a, b) => a.lvl - b.lvl || a.coins - b.coins)[0] || null;