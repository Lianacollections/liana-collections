-- Dummy products for Liana Collections (made-up names, prices and stock; pictures are stand-in photos in public/products, credited at /credits).
-- Optional. Run after setup.sql to fill the shop while real stock is being entered. Re-running replaces them.
delete from public.products where id like 'p%' and id ~ '^p[0-9]+$';

insert into public.products (id, slug, name, category, description, specs, price, was_price, stock, badge, images, rank) values
  ('p1', 'handheld-bidet-sprayer-kit', 'Handheld Bidet Sprayer Kit', 'health-home', 'Handheld toilet sprayer with hose and holder. Easy to fit on most toilets, no tools needed.', '[{"label":"Includes","value":"Sprayer, hose, holder"},{"label":"Fits","value":"Standard toilets"}]'::jsonb, 1850, null, 3, 'Bestseller', array['/products/handheld-bidet-sprayer-kit.jpg', '/products/handheld-bidet-sprayer-kit-2.jpg']::text[], 1),
  ('p2', 'wireless-lapel-microphone', 'Wireless Lapel Microphone', 'electronics', 'Clip-on dual wireless microphone with noise reduction, ideal for interviews, TikTok, live streams and vlogging. Includes charging case.', '[{"label":"Connectivity","value":"2.4GHz Wireless"},{"label":"Battery","value":"8 hours"}]'::jsonb, 2400, null, 14, 'Bestseller', array['/products/wireless-lapel-microphone.jpg', '/products/wireless-lapel-microphone-2.jpg']::text[], 2),
  ('p3', 'adjustable-phone-stand', 'Adjustable Phone Stand', 'accessories', 'Foldable desk stand that holds any phone or small tablet at the angle you like.', '[{"label":"Material","value":"Aluminium alloy"},{"label":"Fits","value":"Phones and small tablets"}]'::jsonb, 650, 800, 42, null, array['/products/adjustable-phone-stand.jpg', '/products/adjustable-phone-stand-2.jpg']::text[], 3),
  ('p4', 'digital-blood-pressure-monitor', 'Digital Blood Pressure Monitor', 'health-home', 'Upper-arm automatic blood pressure monitor with a large display and memory for past readings.', '[{"label":"Type","value":"Upper arm"},{"label":"Power","value":"Batteries or USB"}]'::jsonb, 3200, null, 2, null, array['/products/digital-blood-pressure-monitor.jpg', '/products/digital-blood-pressure-monitor-2.jpg']::text[], 4),
  ('p5', '10000mah-power-bank', '10,000mAh Power Bank', 'electronics', 'Slim 10,000mAh power bank with two USB outputs and a Type-C input.', '[{"label":"Capacity","value":"10,000mAh"},{"label":"Ports","value":"2 USB out, 1 Type-C in"}]'::jsonb, 1950, null, 21, 'New', array['/products/10000mah-power-bank.jpg']::text[], 5),
  ('p6', 'portable-bluetooth-speaker', 'Portable Bluetooth Speaker', 'electronics', 'Pocket-size Bluetooth speaker with strong bass and a built-in mic for calls.', '[{"label":"Connectivity","value":"Bluetooth 5.0"},{"label":"Battery","value":"Up to 6 hours"}]'::jsonb, 2800, null, 0, null, array['/products/portable-bluetooth-speaker.jpg', '/products/portable-bluetooth-speaker-2.jpg']::text[], 6),
  ('p7', 'wireless-earbuds-pro', 'Wireless Earbuds Pro', 'electronics', 'True wireless earbuds with a charging case, touch controls and clear calls.', '[{"label":"Connectivity","value":"Bluetooth 5.x"},{"label":"Case","value":"USB-C charging"}]'::jsonb, 2200, null, 17, null, array['/products/wireless-earbuds-pro.jpg', '/products/wireless-earbuds-pro-2.jpg']::text[], 7),
  ('p8', 'adjustable-laptop-stand', 'Adjustable Laptop Stand', 'accessories', 'Foldable, height-adjustable laptop stand that lifts your screen to eye level.', '[{"label":"Material","value":"Aluminium alloy"},{"label":"Fits","value":"Laptops up to 15.6\""}]'::jsonb, 1600, 1900, 9, null, array['/products/adjustable-laptop-stand.jpg', '/products/adjustable-laptop-stand-2.jpg']::text[], 8),
  ('p9', 'glass-teapot-set', 'Glass Teapot Set', 'health-home', 'Heat-resistant glass teapot with an infuser and a warmer base.', '[{"label":"Material","value":"Heat-resistant glass"},{"label":"Capacity","value":"1 litre"}]'::jsonb, 1400, null, 11, 'New', array['/products/glass-teapot-set.jpg']::text[], 9),
  ('p10', 'oil-filter-pot', 'Oil Filter Pot', 'health-home', 'Stainless steel pot with a fine strainer for filtering and storing cooking oil.', '[{"label":"Material","value":"Stainless steel"},{"label":"Capacity","value":"1.5 litres"}]'::jsonb, 1550, null, 15, null, array['/products/oil-filter-pot.jpg']::text[], 10),
  ('p11', 'ring-light-10-inch-with-tripod', 'Ring Light 10 inch with Tripod', 'accessories', 'Dimmable 10 inch LED ring light with an adjustable tripod and a phone holder. Great for selfies, videos and TikTok.', '[{"label":"Size","value":"10 inch ring"},{"label":"Stand","value":"Tripod, up to 1.6 m"}]'::jsonb, 1800, null, 12, 'New', array['/products/ring-light-10-inch-with-tripod.jpg']::text[], 11),
  ('p12', 'usb-c-fast-charging-cable', 'USB-C Fast Charging Cable', 'accessories', 'Braided 1 metre USB-C cable that charges quickly and syncs data.', '[{"label":"Length","value":"1 metre"},{"label":"Type","value":"USB-A to USB-C"}]'::jsonb, 450, null, 60, null, array['/products/usb-c-fast-charging-cable.jpg']::text[], 12),
  ('p13', '20w-fast-wall-charger', '20W Fast Wall Charger', 'accessories', 'Compact 20W wall charger for fast charging most phones. Three-pin plug.', '[{"label":"Output","value":"20W"},{"label":"Plug","value":"UK three-pin"}]'::jsonb, 900, null, 34, null, array['/products/20w-fast-wall-charger.jpg']::text[], 13),
  ('p14', 'car-phone-holder', 'Car Phone Holder', 'accessories', 'Dashboard phone holder with a strong suction cup and an adjustable clamp.', '[{"label":"Mount","value":"Dashboard suction"},{"label":"Fits","value":"Phones 4 to 7 inch"}]'::jsonb, 750, 950, 28, null, array['/products/car-phone-holder.jpg']::text[], 14),
  ('p15', 'phone-tripod-stand', 'Phone Tripod Stand', 'accessories', 'Lightweight flexible tripod with a phone clamp, for filming and photos.', '[{"label":"Height","value":"Up to 1.2 m"},{"label":"Fits","value":"Phones"}]'::jsonb, 1100, null, 19, null, array['/products/phone-tripod-stand.jpg']::text[], 15),
  ('p16', 'laptop-sleeve-15-inch', 'Laptop Sleeve 15 inch', 'accessories', 'Padded water-resistant sleeve with a front pocket for your charger.', '[{"label":"Fits","value":"Laptops up to 15.6\""},{"label":"Material","value":"Padded fabric"}]'::jsonb, 1300, 1700, 16, 'Clearance', array['/products/laptop-sleeve-15-inch.jpg']::text[], 16),
  ('p17', 'wireless-mouse', 'Wireless Mouse', 'electronics', 'Quiet 2.4GHz wireless mouse with a USB receiver and adjustable speed.', '[{"label":"Connectivity","value":"2.4GHz wireless"},{"label":"Power","value":"1 AA battery"}]'::jsonb, 1200, null, 23, null, array['/products/wireless-mouse.jpg']::text[], 17),
  ('p18', 'smart-fitness-band', 'Smart Fitness Band', 'electronics', 'Fitness band that tracks steps, heart rate and sleep, and shows phone notifications.', '[{"label":"Battery","value":"Up to 7 days"},{"label":"Water","value":"Splash resistant"}]'::jsonb, 2900, null, 8, 'Bestseller', array['/products/smart-fitness-band.jpg']::text[], 18),
  ('p19', 'usb-mini-desk-fan', 'USB Mini Desk Fan', 'electronics', 'Quiet rechargeable desk fan with three speeds. Powered by USB or battery.', '[{"label":"Speeds","value":"3"},{"label":"Power","value":"USB or battery"}]'::jsonb, 850, 1150, 31, 'Clearance', array['/products/usb-mini-desk-fan.jpg']::text[], 19),
  ('p20', 'wrist-blood-pressure-monitor', 'Wrist Blood Pressure Monitor', 'health-home', 'Compact wrist blood pressure monitor, easy to carry and use at home.', '[{"label":"Type","value":"Wrist"},{"label":"Memory","value":"60 readings"}]'::jsonb, 1499, null, 10, 'Bestseller', array['/products/wrist-blood-pressure-monitor.jpg']::text[], 20),
  ('p21', 'electric-bidet-seat', 'Electric Bidet Seat', 'health-home', 'Electric bidet seat with a warm water wash and adjustable pressure.', '[{"label":"Wash","value":"Warm water"},{"label":"Fits","value":"Most toilets"}]'::jsonb, 1999, null, 7, null, array['/products/electric-bidet-seat.jpg']::text[], 21),
  ('p22', 'digital-kitchen-scale', 'Digital Kitchen Scale', 'health-home', 'Accurate digital scale up to 5 kg with a clear display and a tare button.', '[{"label":"Capacity","value":"5 kg"},{"label":"Accuracy","value":"1 g"}]'::jsonb, 1100, null, 13, null, array['/products/digital-kitchen-scale.jpg']::text[], 22),
  ('p23', 'infrared-thermometer', 'Infrared Thermometer', 'health-home', 'Non-contact infrared thermometer with a fast reading and a backlit display.', '[{"label":"Reading","value":"1 second"},{"label":"Type","value":"No contact"}]'::jsonb, 1600, 1900, 2, null, array['/products/infrared-thermometer.jpg']::text[], 23),
  ('p24', 'stainless-water-bottle', 'Stainless Water Bottle 750ml', 'health-home', 'Double-wall insulated bottle that keeps drinks cold or hot for hours.', '[{"label":"Capacity","value":"750 ml"},{"label":"Material","value":"Stainless steel"}]'::jsonb, 1200, null, 25, 'New', array['/products/stainless-water-bottle.jpg']::text[], 24);

insert into public.product_costs (product_id, cost) values
  ('p1', 1150),
  ('p2', 1700),
  ('p3', 380),
  ('p4', 2300),
  ('p5', 1250),
  ('p6', 1900),
  ('p7', 1400),
  ('p8', 1050),
  ('p9', 850),
  ('p10', 1000),
  ('p11', 1150),
  ('p12', 220),
  ('p13', 550),
  ('p14', 420),
  ('p15', 650),
  ('p16', 800),
  ('p17', 750),
  ('p18', 1900),
  ('p19', 480),
  ('p20', 1000),
  ('p21', 1300),
  ('p22', 650),
  ('p23', 1050),
  ('p24', 700);

-- Two demo kits made from the products above.
delete from public.kits where id in ('k1', 'k2');
insert into public.kits (id, slug, name, blurb, product_ids, price) values
  ('k1', 'tiktok-creator-kit', 'TikTok Creator Kit', 'Light, stand and mic for filming at home.', array['p11', 'p15', 'p2'], 4700),
  ('k2', 'home-health-kit', 'Home Health Kit', 'Check blood pressure and temperature at home.', array['p4', 'p23'], 4300);

-- The two department slides on the home banner show the demo mic and teapot.
update public.banner_slides set product_id = 'p2' where id = 'b-electronics';
update public.banner_slides set product_id = 'p9' where id = 'b-health';
