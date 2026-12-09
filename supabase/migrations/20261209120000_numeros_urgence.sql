-- =============================================================================
-- Numéros d'urgence affichés sur les fiches (liste ARCEP, à faire confirmer par
-- la police avant la production). Modifiables sans redéployer : il suffit de
-- changer la valeur ici ; le site la reprend en quelques minutes.
-- Les paramètres marqués « public » sont lisibles par tous les visiteurs.
-- =============================================================================

alter table public.parametres add column public boolean not null default false;

grant select on public.parametres to anon;
create policy "lecture des paramètres publics" on public.parametres for select to anon, authenticated
  using (public);

insert into public.parametres (cle, valeur, description, public) values
  ('numero_police', '"117"',
   'Numéro de la police, affiché sur chaque fiche (liste ARCEP, à faire confirmer par la police).', true),
  ('numero_brigade_mineurs', '"160"',
   'Numéro de la Brigade des mineurs, affiché en plus sur les fiches de mineurs (liste ARCEP, à faire confirmer).', true);

-- Un numéro d'urgence ne contient que des chiffres (2 à 15).
alter table public.parametres add constraint numero_urgence_valide check (
  cle not like 'numero_%' or (jsonb_typeof(valeur) = 'string' and (valeur #>> '{}') ~ '^[0-9]{2,15}$')
);
