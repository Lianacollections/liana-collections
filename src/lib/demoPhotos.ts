/**
 * Stand-in product photos for the demo shop, from Wikimedia Commons (public/products/).
 * They show the kind of item, not Liana's actual stock: she replaces them with her own photos.
 * Some are CC BY, which means a credit is required wherever they are shown; /credits lists them all.
 */

export const DEMO_PHOTOS: Record<string, string[]> = {
  'handheld-bidet-sprayer-kit': ['/products/handheld-bidet-sprayer-kit.jpg', '/products/handheld-bidet-sprayer-kit-2.jpg'],
  'wireless-lapel-microphone': ['/products/wireless-lapel-microphone.jpg', '/products/wireless-lapel-microphone-2.jpg'],
  'adjustable-phone-stand': ['/products/adjustable-phone-stand.jpg', '/products/adjustable-phone-stand-2.jpg'],
  'digital-blood-pressure-monitor': ['/products/digital-blood-pressure-monitor.jpg', '/products/digital-blood-pressure-monitor-2.jpg'],
  '10000mah-power-bank': ['/products/10000mah-power-bank.jpg'],
  'portable-bluetooth-speaker': ['/products/portable-bluetooth-speaker.jpg', '/products/portable-bluetooth-speaker-2.jpg'],
  'wireless-earbuds-pro': ['/products/wireless-earbuds-pro.jpg', '/products/wireless-earbuds-pro-2.jpg'],
  'adjustable-laptop-stand': ['/products/adjustable-laptop-stand.jpg', '/products/adjustable-laptop-stand-2.jpg'],
  'glass-teapot-set': ['/products/glass-teapot-set.jpg'],
  'oil-filter-pot': ['/products/oil-filter-pot.jpg'],
  'ring-light-10-inch-with-tripod': ['/products/ring-light-10-inch-with-tripod.jpg'],
  'usb-c-fast-charging-cable': ['/products/usb-c-fast-charging-cable.jpg'],
  '20w-fast-wall-charger': ['/products/20w-fast-wall-charger.jpg'],
  'car-phone-holder': ['/products/car-phone-holder.jpg'],
  'phone-tripod-stand': ['/products/phone-tripod-stand.jpg'],
  'laptop-sleeve-15-inch': ['/products/laptop-sleeve-15-inch.jpg'],
  'wireless-mouse': ['/products/wireless-mouse.jpg'],
  'smart-fitness-band': ['/products/smart-fitness-band.jpg'],
  'usb-mini-desk-fan': ['/products/usb-mini-desk-fan.jpg'],
  'wrist-blood-pressure-monitor': ['/products/wrist-blood-pressure-monitor.jpg'],
  'electric-bidet-seat': ['/products/electric-bidet-seat.jpg'],
  'digital-kitchen-scale': ['/products/digital-kitchen-scale.jpg'],
  'infrared-thermometer': ['/products/infrared-thermometer.jpg'],
  'stainless-water-bottle': ['/products/stainless-water-bottle.jpg'],
};

export interface PhotoCredit { file: string; title: string; author: string; licence: string; page: string }

export const PHOTO_CREDITS: PhotoCredit[] = [
  { file: '/products/10000mah-power-bank.jpg', title: 'Samsung powerbank EB-U1200 Fast Charge (2022) — Mattes 2022-11-09', author: 'Mateus2019', licence: 'CC BY 2.0 de', page: 'https://commons.wikimedia.org/wiki/File:Samsung_powerbank_EB-U1200_Fast_Charge_(2022)_%E2%80%94_Mattes_2022-11-09.jpg' },
  { file: '/products/20w-fast-wall-charger.jpg', title: 'Battery charger set C76A Pro in Tashkent Region', author: 'Sevayuu', licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:Battery_charger_set_C76A_Pro_in_Tashkent_Region.jpg' },
  { file: '/products/adjustable-laptop-stand.jpg', title: 'Dell laptop on a stand in a museum', author: 'Marcin Wichary', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Dell_laptop_on_a_stand_in_a_museum.jpg' },
  { file: '/products/adjustable-laptop-stand-2.jpg', title: 'C.2007. Ground checking aerially collected Forest Health GIS data with a laptop, Arcview, and a truck. (39073902565)', author: 'R6, State & Private Forestry, Forest Health Protection', licence: 'Public domain', page: 'https://commons.wikimedia.org/wiki/File:C.2007._Ground_checking_aerially_collected_Forest_Health_GIS_data_with_a_laptop,_Arcview,_and_a_truck._(39073902565).jpg' },
  { file: '/products/adjustable-phone-stand.jpg', title: 'Souvenir. The phone stand. The Obelisk to the Hero City of Leningrad', author: 'Walter-Walter T.T.', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Souvenir._The_phone_stand._The_Obelisk_to_the_Hero_City_of_Leningrad.jpg' },
  { file: '/products/adjustable-phone-stand-2.jpg', title: '360 Grad Panorama-Stativ Zeitraffer Timelapse Stand 4', author: 'Burkhard Mücke', licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:360_Grad_Panorama-Stativ_Zeitraffer_Timelapse_Stand_4.jpg' },
  { file: '/products/car-phone-holder.jpg', title: 'Smartphone mounted on car dashboard during a drive in a modern vehicle with a focus on navigation use', author: 'Shixart1985', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Smartphone_mounted_on_car_dashboard_during_a_drive_in_a_modern_vehicle_with_a_focus_on_navigation_use.jpg' },
  { file: '/products/digital-blood-pressure-monitor.jpg', title: 'Close-up of a woman using a blood pressure monitor', author: 'Shixart1985', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Close-up_of_a_woman_using_a_blood_pressure_monitor.jpg' },
  { file: '/products/digital-blood-pressure-monitor-2.jpg', title: 'Digital blood pressure monitor strap on woman s arm', author: 'Shixart1985', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Digital_blood_pressure_monitor_strap_on_woman_s_arm.jpg' },
  { file: '/products/digital-kitchen-scale.jpg', title: 'OXO Food Scale (54816588739)', author: "Frank O'Grady", licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:OXO_Food_Scale_(54816588739).jpg' },
  { file: '/products/electric-bidet-seat.jpg', title: '002 Toilet bowl with a bidet spray hose in a public restroom in Singapore city', author: 'Marek Ślusarczyk (Tupungato) Photo portfolio', licence: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:002_Toilet_bowl_with_a_bidet_spray_hose_in_a_public_restroom_in_Singapore_city.jpg' },
  { file: '/products/glass-teapot-set.jpg', title: 'Deksel van theepot, BK-NM-6991-2', author: 'Rijksmuseum', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Deksel_van_theepot,_BK-NM-6991-2.jpg' },
  { file: '/products/handheld-bidet-sprayer-kit.jpg', title: 'Bidee shower', author: 'SeppVei', licence: 'Public domain', page: 'https://commons.wikimedia.org/wiki/File:Bidee_shower.jpg' },
  { file: '/products/handheld-bidet-sprayer-kit-2.jpg', title: 'Bum Gun Detail', author: 'Sv7n', licence: 'CC BY 3.0', page: 'https://commons.wikimedia.org/wiki/File:Bum_Gun_Detail.JPG' },
  { file: '/products/infrared-thermometer.jpg', title: 'Infrared forehead thermometer, made in China', author: 'Syced', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Infrared_forehead_thermometer,_made_in_China.jpg' },
  { file: '/products/laptop-sleeve-15-inch.jpg', title: 'Laptop Case Merchandise of WikiPandu', author: 'WikiPandu Team', licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:Laptop_Case_Merchandise_of_WikiPandu.jpg' },
  { file: '/products/oil-filter-pot.jpg', title: 'Stainless kitchen container with cover', author: 'Yapparina', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Stainless_kitchen_container_with_cover.jpg' },
  { file: '/products/phone-tripod-stand.jpg', title: 'Lumia 820 + Flexible Octopus Tripod Gorillapod Imitation + GUMP 1 4 Screwhead Smartphone Holder Mount (10486845003)', author: 'I G', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Lumia_820_%2B_Flexible_Octopus_Tripod_Gorillapod_Imitation_%2B_GUMP_1_4_Screwhead_Smartphone_Holder_Mount_(10486845003).jpg' },
  { file: '/products/portable-bluetooth-speaker.jpg', title: 'Sony Wireless Speaker (30061542598)', author: 'unmatched value', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Sony_Wireless_Speaker_(30061542598).jpg' },
  { file: '/products/portable-bluetooth-speaker-2.jpg', title: 'Audio-blur-close-up-1034653', author: 'Tom Swinnen', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Audio-blur-close-up-1034653.jpg' },
  { file: '/products/ring-light-10-inch-with-tripod.jpg', title: 'Ring Light 25280737679', author: 'Serhan Meewisse', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Ring_Light_25280737679.jpg' },
  { file: '/products/smart-fitness-band.jpg', title: 'Samsung Galaxy Fit2', author: 'Kulawik.pl', licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Fit2.jpg' },
  { file: '/products/stainless-water-bottle.jpg', title: 'Metal Water Bottles', author: 'Amraepowell', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Metal_Water_Bottles.jpeg' },
  { file: '/products/usb-c-fast-charging-cable.jpg', title: 'USB-C cable 2017 A', author: 'Fructibus', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:USB-C_cable_2017_A.jpg' },
  { file: '/products/usb-mini-desk-fan.jpg', title: 'Mini ventilateur usb', author: 'Exilexi', licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:Mini_ventilateur_usb.jpg' },
  { file: '/products/wireless-earbuds-pro.jpg', title: 'ActiveSound wireless earbuds by Hykker (POJM200483)', author: 'Not named on Commons', licence: 'Public domain', page: 'https://commons.wikimedia.org/wiki/File:ActiveSound_wireless_earbuds_by_Hykker_(POJM200483).jpg' },
  { file: '/products/wireless-earbuds-pro-2.jpg', title: 'Yamaha TW-E3A Earbuds Customize, Japan; April 2021 (01)', author: 'MIKI Yoshihito. (#mikiyoshihito)', licence: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:Yamaha_TW-E3A_Earbuds_Customize,_Japan;_April_2021_(01).jpg' },
  { file: '/products/wireless-lapel-microphone.jpg', title: 'GA100 Mic', author: '多多123', licence: 'CC BY 4.0', page: 'https://commons.wikimedia.org/wiki/File:GA100_Mic.png' },
  { file: '/products/wireless-lapel-microphone-2.jpg', title: 'Technology-g9f60c2df6 1920', author: 'Florian-Media', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Technology-g9f60c2df6_1920.jpg' },
  { file: '/products/wireless-mouse.jpg', title: 'Hoco-gm29-wireless-3', author: 'I13Robin', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Hoco-gm29-wireless-3.jpg' },
  { file: '/products/wrist-blood-pressure-monitor.jpg', title: 'An Omron wrist blood pressure monitor', author: 'Marvelousola01', licence: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:An_Omron_wrist_blood_pressure_monitor.jpg' },
];
