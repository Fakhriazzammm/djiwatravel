-- Pendaftaran reseller kini otomatis disetujui; setujui yang masih menunggu.
update resellers set status='approved', approved_at=now(), updated_at=now() where status='pending';
