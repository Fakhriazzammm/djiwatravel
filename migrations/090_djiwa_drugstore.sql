-- Djiwa Drugstore: a curated Kesehatan shelf. Prices were set in IDR and stored as yen at the
-- rate of the day (IDR 114 per yen); the Admin catalogue can hide any item.
alter table shopping_catalog_items drop constraint if exists shopping_catalog_items_brand_check;
alter table shopping_catalog_items add constraint shopping_catalog_items_brand_check
  check (brand in ('uniqlo','gu','legato','anello','longchamp','donki','muji','drugstore'));
alter table shopping_catalog_items drop constraint if exists shopping_catalog_items_category_check;
alter table shopping_catalog_items add constraint shopping_catalog_items_category_check
  check (category in ('Atasan','Bawahan','Jaket','Inner','Tas','Lainnya','Obat & Plester','Suplemen','Skincare','Perawatan'));

insert into shopping_catalog_items
  (country, brand, product_code, name, name_id, category, price_minor, image_url, product_url, trend_score, rating, rating_count, gallery)
select 'JP', 'drugstore', v.code, v.name, v.name_id, v.category, v.price, '/shopper-products/drugstore/' || v.code || '.jpg',
       'https://djiwatravel.com/titip-belanja/drugstore', v.trend, 5.0, 0, '[]'::jsonb
from (values
  ('roihi-tsuboko-78','Roihi-Tsuboko Plester Koyo 78 pcs','Roihi-Tsuboko Koyo Hangat 78 pcs','Obat & Plester',1009,80),
  ('ryukakusan-direct-mint-16','Ryukakusan Direct Stick Mint 16 Sachet','Ryukakusan Direct Mint 16 Sachet (Pereda Tenggorokan)','Obat & Plester',876,79),
  ('salonpas-ae-140','Salonpas Ae 140 Lembar','Salonpas Ae Plester Pereda Nyeri 140 Lembar','Obat & Plester',2455,78),
  ('ammeltz-yoko-yoko-a','Ammeltz Yoko Yoko A 80ml','Ammeltz Yoko Yoko A Anti Nyeri Otot 80ml','Obat & Plester',1227,77),
  ('pabron-gold-a-210','Pabron Gold A 210 Tablet','Pabron Gold A Obat Flu 210 Tablet','Obat & Plester',2737,76),
  ('pabron-kids-syrup','Pabron Kids Kaze Syrup 120ml','Pabron Kids Sirup Batuk Flu Anak 120ml','Obat & Plester',1272,75),
  ('smile-40-premium','Smile 40 Premium 15ml','Smile 40 Premium Tetes Mata 15ml','Obat & Plester',1465,74),
  ('rohto-v-premium','Rohto V Premium 15ml','Rohto V Premium Tetes Mata 15ml','Obat & Plester',2272,73),
  ('aneron-niscap','Aneron Niscap 10 Kapsul','Aneron Niscap Obat Mabuk Perjalanan 10 Kapsul','Obat & Plester',2158,72),
  ('taisho-sempa-petite-berry','Taisho Sempa Petite Berry 10 Tablet','Taisho Sempa Petite Berry Obat Mabuk Anak','Obat & Plester',1053,71),
  ('strong-wakamoto','Strong Wakamoto Granule 24 Sachet','Strong Wakamoto Serbuk Pencernaan 24 Sachet','Obat & Plester',2088,70),
  ('ohta-isan-s','Ohta Isan S 18 Sachet','Ohta Isan Serbuk Asam Lambung 18 Sachet','Obat & Plester',474,69),
  ('orihiro-squalene-360','Orihiro Deep Sea Shark Squalene 360 Butir','Orihiro Squalene Minyak Hati Hiu 360 Butir','Suplemen',3508,68),
  ('dhc-vitamin-c-60','DHC Vitamin C Hard Capsule 60 Hari','DHC Vitamin C 60 Hari','Suplemen',658,67),
  ('meiji-amino-collagen','Meiji Amino Collagen Premium 196g','Meiji Amino Collagen Premium 196g','Suplemen',4605,66),
  ('pair-acne-cream-w','Lion Pair Acne Cream W 14g','Lion Pair Acne Krim Jerawat 14g','Skincare',1228,65),
  ('pair-acne-creamy-foam','Lion Pair Acne Creamy Foam 80g','Lion Pair Acne Creamy Foam Sabun Wajah 80g','Skincare',1816,64),
  ('keana-rice-pack','Keana Nadeshiko Rice Pack','Keana Rice Mask Masker Wajah Beras','Skincare',1368,63),
  ('anessa-perfect-uv-gel','Anessa Perfect UV Skincare Gel','Anessa Perfect UV Sunscreen Gel SPF50+','Skincare',2588,62),
  ('fino-premium-touch-mask','Fino Premium Touch Hair Mask 230g','Fino Premium Touch Masker Rambut 230g','Perawatan',1860,61),
  ('kao-cape-extra-keep','Kao Cape Extra Keep Hair Spray','Kao Cape Extra Keep Hair Spray','Perawatan',1518,60),
  ('lion-white-and-white','Lion White & White 150g','Lion White & White Pasta Gigi 150g','Perawatan',1456,59),
  ('pelican-peach-soap','Pelican Koisuru Oshiri Peach 80g','Pelican Sabun Pemutih Peach 80g','Perawatan',1184,58),
  ('kincho-mosquito-spray','Kincho Mosquito-Free Spray 200 Hari 45ml','Kincho Anti Nyamuk Spray 200 Hari 45ml','Perawatan',2272,57)
) as v(code, name, name_id, category, price, trend)
on conflict (brand, product_code) do nothing;
