-- =============================================================================
-- Référentiel : les 12 départements et 77 communes du Bénin.
-- Données de référence (aussi en production), pas des données de démonstration.
-- =============================================================================

insert into public.departements (code, nom) values
  ('alibori', 'Alibori'),
  ('atacora', 'Atacora'),
  ('atlantique', 'Atlantique'),
  ('borgou', 'Borgou'),
  ('collines', 'Collines'),
  ('couffo', 'Couffo'),
  ('donga', 'Donga'),
  ('littoral', 'Littoral'),
  ('mono', 'Mono'),
  ('oueme', 'Ouémé'),
  ('plateau', 'Plateau'),
  ('zou', 'Zou');

insert into public.communes (departement, nom)
select d, unnest(c) from (values
  ('alibori',    array['Banikoara', 'Gogounou', 'Kandi', 'Karimama', 'Malanville', 'Ségbana']),
  ('atacora',    array['Boukoumbé', 'Cobly', 'Kérou', 'Kouandé', 'Matéri', 'Natitingou', 'Péhunco', 'Tanguiéta', 'Toucountouna']),
  ('atlantique', array['Abomey-Calavi', 'Allada', 'Kpomassè', 'Ouidah', 'Sô-Ava', 'Toffo', 'Tori-Bossito', 'Zè']),
  ('borgou',     array['Bembèrèkè', 'Kalalé', 'N''Dali', 'Nikki', 'Parakou', 'Pèrèrè', 'Sinendé', 'Tchaourou']),
  ('collines',   array['Bantè', 'Dassa-Zoumè', 'Glazoué', 'Ouèssè', 'Savalou', 'Savè']),
  ('couffo',     array['Aplahoué', 'Djakotomey', 'Dogbo', 'Klouékanmè', 'Lalo', 'Toviklin']),
  ('donga',      array['Bassila', 'Copargo', 'Djougou', 'Ouaké']),
  ('littoral',   array['Cotonou']),
  ('mono',       array['Athiémé', 'Bopa', 'Comè', 'Grand-Popo', 'Houéyogbé', 'Lokossa']),
  ('oueme',      array['Adjarra', 'Adjohoun', 'Aguégués', 'Akpro-Missérété', 'Avrankou', 'Bonou', 'Dangbo', 'Porto-Novo', 'Sèmè-Kpodji']),
  ('plateau',    array['Adja-Ouèrè', 'Ifangni', 'Kétou', 'Pobè', 'Sakété']),
  ('zou',        array['Abomey', 'Agbangnizoun', 'Bohicon', 'Covè', 'Djidja', 'Ouinhi', 'Za-Kpota', 'Zagnanado', 'Zogbodomey'])
) as t(d, c);

do $$
begin
  if (select count(*) from public.communes) <> 77 then
    raise exception 'Le référentiel doit contenir 77 communes.';
  end if;
end;
$$;
