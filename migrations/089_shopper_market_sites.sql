-- Titip Belanja: link reader for more Japanese shops (Yahoo! Shopping and other shops that state a yen price).
-- Additive: widens the allowed site values of already stored listings.
set lock_timeout = '5s';

alter table shopping_market_items drop constraint if exists shopping_market_items_site_check;
alter table shopping_market_items
  add constraint shopping_market_items_site_check
  check (site in ('mercari','rakuten','yahoo','other'));
