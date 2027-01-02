
/* AIBOS_I18N_V2 — fail-closed, atomic locale activation.
   English remains the source language. Kinyarwanda favors clear everyday Rwandan
   merchant wording; French uses standard business/accounting vocabulary.
   The selected language is device-local and does not change business records,
   account settings, currency, dates, or Shericeri's separate voice-language setting. */
(function(){
  'use strict';
  if(window.AIBOS_I18N&&window.AIBOS_I18N.version==='3')return;
  const dictionaries={
    rw:{
      'good morning,':'Mwaramutse,',
      'dashboard':'Ahabanza','home':'Ahabanza','sell':'Gurisha','stock':'Ibicuruzwa / Stock','more':'Ibindi','record sale':'Andika igurisha','record a sale':'Andika igurisha',
      'records':'Ibyanditswe','aibos command center':'Igenzura ry’ubucuruzi',
      'add a new product':'Ongeramo igicuruzwa Gishya','restock / reorder':'Rangura','customer invoice':'Inyemezabuguzi y’umukiriya','supplier bill':'Inyemezabuguzi y’utanga ibicuruzwa','suppliers & purchases':'Abaranguza n’ibyaguzwe','ai business insight':'Inama z’ubucuruzi za AI','general business insight':'Inama rusange ku bucuruzi','refresh insight':'Ongera ubone inama','one integrated view of performance, risks and opportunities across your business.':'Isesengura rusange ry’imikorere y’ubucuruzi, ibyago n’amahirwe bihari.','a general business review covering sales, customers, inventory, suppliers, expenses, cash flow, profitability, risks and opportunities.':'Isuzuma rusange ry’igurisha, abakiriya, ububiko, abaranguza, amafaranga akoreshwa, uko amafaranga yinjira n’asohoka, inyungu, ibyago n’amahirwe.','open this page to generate an insight from your recorded business data.':'Fungura uru rupapuro kugira ngo ubone inama zishingiye ku makuru y’ubucuruzi wanditse.','return':'Ibyasubijwe',
      'ai advisor':'Umujyanama w’ubucuruzi (AI)','shericeri':'Shericeri','settings':'Igenamiterere',
    'revenue':'Amafaranga yinjiye','receivables':'Amafaranga abakiriya batarishyura','receivable':'Amafaranga umukiriya atarishyura','profit':'Inyungu','profits':'Inyungu','void':'Hagarika','voided':'Byahagaritswe','favorite':'Ibyo ukunda','favorites':'Ibyo ukunda','add products':'Ongeraho ibicuruzwa','add product':'Ongeraho igicuruzwa','pending sync':'Ibikorwa bitegereje koherezwa','pending syncs':'Ibikorwa bitegereje koherezwa','devices added':'Ibikoresho byongeweho','device added':'Igikoresho cyongeweho','ai priorities':'Ibyo AI ishyira imbere','priority':'Icyihutirwa','audit trail':'Amateka y’ibikorwa',
      'money':'Amafaranga','inventory':'Ibicuruzwa / Stock','inventory / stock':'Ububiko bw’ibicuruzwa',
      'stock':'Ibicuruzwa / Stock','products':'Ibicuruzwa','sales':'Ibyagurishijwe',
      'expenses':'Amafaranga yakoreshejwe','customers':'Abakiriya','suppliers':'Abaranguza',
      'purchases':'Ibyaguzwe','reports':'Raporo','financial reports':'Raporo z’imari',
      'management reports':'Raporo z’ubuyobozi','report period':'Igihe cya raporo',
      'general ledger':'Igitabo cy’ibaruramari','audit trail':'Amateka y’ibikorwa',
      'team access & responsibilities':'Uburenganzira n’inshingano by’abakozi',
      'team members':'Abakozi','add team member':'Ongeraho umukozi','refresh team':'Kongera kureba abakozi',
      'full name':'Amazina yose','username (optional)':'Izina ukoresha (si ngombwa)',
      'email':'Imeyili','phone':'Telefoni','pin (6–8 digits)':'PIN (imibare 6–8)',
      'role':'Inshingano','responsibilities':'Imirimo ashinzwe',
      'cashier':'Uwakira amafaranga','inventory officer':'Ushinzwe ububiko',
      'accountant':'Umucungamutungo','manager':'Umuyobozi','admin':'Ushinzwe ubuyobozi',
      'custom':'Ibindi','owner':'Nyir’ubucuruzi','staff':'Umukozi',
      'view and record sales':'Kureba no kwandika ibyagurishijwe',
      'edit / void / delete sales':'Guhindura, guhagarika cyangwa gusiba igurisha',
      'view and manage inventory':'Kureba no gucunga ububiko',
      'view and manage expenses':'Kureba no kwandika amafaranga yakoreshejwe',
      'view financial reports':'Kureba raporo z’imari',
      'manage accounting and finance':'Gucunga ibaruramari n’imari',
      'manage customers':'Gucunga abakiriya','manage suppliers and purchases':'Gucunga abagemura n’ibyaguzwe',
      'view audit trail':'Kureba amateka y’ibikorwa','manage team access':'Gucunga uburenganzira bw’abakozi',
      'enable':'Fungura konti','disable':'Hagarika konti','enabled':'Konti irakora','disabled':'Konti yahagaritswe',
      'active':'Arakora','suspended':'Yahagaritswe','save':'Bika','cancel':'Reka',
      'delete':'Siba','edit':'Hindura','update':'Vugurura','add':'Ongeraho','remove':'Kuraho',
      'search':'Shakisha','filter':'Shungura','clear':'Siba ibyo wahisemo','close':'Funga',
      'back':'Subira inyuma','refresh':'Ongera urebe','submit':'Ohereza','confirm':'Emeza',
      'continue':'Komeza','sign out':'Sohoka','sign in':'Injira','login':'Kwinjira',
      'export backup':'Bika kopi y’amakuru','import backup':'Shyiramo kopi y’amakuru',
      'add sample products':'Ongeraho ibicuruzwa by’igerageza',
      'business / merchant name':'Izina ry’ubucuruzi','primary category':'Icyiciro cy’ubucuruzi',
      'tin number':'Nimero y’isoresha (TIN)','fiscal year':'Umwaka w’ibaruramari',
      'country':'Igihugu','currency':'Ifaranga','save settings':'Bika igenamiterere',
      'online':'Internet irakora','offline':'Nta internet ihari','sync now':'Ohereza amakuru kuri sisitemu',
      'pending activity':'Ibikorwa bitaroherezwa','pending activities':'Ibikorwa bitaroherezwa',
      'offline status':'Imiterere ya internet','checking server…':'Turimo kugenzura seriveri…',
      'good morning':'Mwaramutse','your business':'Ubucuruzi bwawe',
      'products, stock levels, imports and stock history.':'Ibicuruzwa, ingano yabyo mu bubiko, ibyinjijwe n’amateka yabyo.',
      'record and review business expenses.':'Andika kandi urebe amafaranga ubucuruzi bwakoresheje.',
      'revenue':'Amafaranga yinjiye','profit':'Inyungu','net profit':'Inyungu nyayo',
      'gross profit':'Inyungu mbere yo gukuramo andi mafaranga','loss':'Igihombo',
      'cost of goods sold':'Ikiguzi cy’ibicuruzwa byagurishijwe','cogs':'Ikiguzi cy’ibyagurishijwe',
      'expenses':'Amafaranga yakoreshejwe','quantity':'Umubare','qty':'Umubare',
      'price':'Igiciro','selling price':'Igiciro cyo kugurisha','cost':'Ikiguzi',
      'unit cost':'Ikiguzi cya kimwe','total':'Igiteranyo','date':'Itariki',
      'today':'Uyu munsi','this week':'Iki cyumweru','this month':'Uku kwezi',
      'this year':'Uyu mwaka','custom range':'Igihe wahisemo','yearly':'Umwaka wose',
      'daily':'Buri munsi','weekly':'Buri cyumweru','monthly':'Buri kwezi',
      'top-selling products':'Ibicuruzwa byagurishijwe cyane',
      'best-selling products':'Ibicuruzwa bigurishwa cyane',
      'highest-profit products':'Ibicuruzwa byinjiriza inyungu nyinshi',
      'inventory value':'Agaciro k’ibiri mu bubiko','stock in':'Ibyinjiye mu bubiko',
      'stock out':'Ibyasohotse mu bubiko','stock balance':'Ibiri mu bubiko',
      'stock movement':'Imigendekere y’ibicuruzwa','stock movements':'Ibyinjiye n’ibyasohotse mu bubiko',
      'received':'Byakiriwe','adjustment':'Gukosora umubare','write-off':'Ibyangiritse cyangwa byatakaye',
      'customer return':'Ibyagaruwe n’umukiriya','reason':'Impamvu','reason required':'Ugomba kwandika impamvu',
      'recorded by':'Byanditswe na','created by':'Byakozwe na','last updated':'Iheruka kuvugururwa',
      'audit log':'Amateka y’impinduka','activity history':'Amateka y’ibikorwa',
      'transaction':'Igikorwa cy’amafaranga','transactions':'Ibikorwa by’amafaranga',
      'invoice':'Inyemezabuguzi','receipt':'Inyemezabwishyu','customer':'Umukiriya',
      'product':'Igicuruzwa','category':'Icyiciro','description':'Ibisobanuro',
      'notes':'Icyitonderwa','status':'Imiterere','amount':'Amafaranga',
      'payment method':'Uburyo bwo kwishyura','cash':'Amafaranga mu ntoki',
      'mobile money':'Mobile Money','bank':'Banki','paid':'Byishyuwe','unpaid':'Ntibyishyuwe',
      'low stock':'Ibicuruzwa biri hafi gushira','reorder':'Kongera ibicuruzwa mu bubiko',
      'expiry date':'Itariki ntarengwa yo gukoresha','expired':'Byarengeje igihe',
      'save changes':'Bika impinduka','confirm sale':'Emeza igurisha',
      'record sale':'Andika igurisha','add product':'Ongeraho igicuruzwa',
      'edit product':'Hindura igicuruzwa','delete product':'Siba igicuruzwa',
      'void sale':'Hagarika igurisha','void reason':'Impamvu yo guhagarika igurisha',
      'are you sure?':'Urabyemeza?','no data found':'Nta makuru abonetse',
      'no records found':'Nta byanditswe bibonetse','loading…':'Birimo gufunguka…',
      'save':'Bika','success':'Byagenze neza','error':'Habaye ikibazo',
      'please try again.':'Ongera ugerageze.','required':'Birakenewe',
      'optional':'Si ngombwa','select':'Hitamo','choose language':'Hitamo ururimi','choose app language':'Hitamo ururimi rwa porogaramu',
      'language / ururimi / langue':'Ururimi / Language / Langue',
    'tap to start talking with shericeri.':'Kanda utangire kuganira na Shericeri.',
    'français':'Igifaransa','ikinyarwanda':'Ikinyarwanda','english':'Icyongereza',
      'english':'Icyongereza','kinyarwanda':'Ikinyarwanda','french':'Igifaransa',
      'continue to my business':'Komeza ku bucuruzi bwanjye',
      'your data is stored in your supabase account, synced across devices.':'Amakuru yawe abikwa kuri konti yawe kandi akoherezwa ku bikoresho ukoresha.',
      'create individual logins and assign each employee only the responsibilities and access they need.':'Ha buri mukozi uburyo bwe bwo kwinjira, umuhe gusa uburenganzira n’imirimo akeneye.',
      'enter the reason':'Andika impamvu','morning shift, stock receiving, daily cash close':'Urugero: akazi ko mu gitondo, kwakira ibicuruzwa, kubara amafaranga ku munsi',
      'view and record sales':'Kureba no kwandika ibyagurishijwe',
      'sales history':'Amateka y’ibyagurishijwe','expense history':'Amateka y’amafaranga yakoreshejwe',
      'financial summary':'Incamake y’imari','cash flow':'Uko amafaranga yinjira n’asohoka',
      'accounts receivable':'Amafaranga abakiriya bakurimo','accounts payable':'Amafaranga ugomba kwishyura',
      'trial balance':'Urutonde rw’uko konti zingana','balance sheet':'Imbonerahamwe y’umutungo n’imyenda',
      'income statement':'Raporo y’inyungu n’igihombo','journal entries':'Ibyanditswe mu gitabo cy’ibaruramari',
      'check ledger integrity':'Genzura niba ibaruramari ritunganye',
      'data':'Amakuru','export':'Ohereza hanze','import':'Injiza amakuru',
      'refresh team':'Ongera urebe abakozi','team access':'Uburenganzira bw’abakozi',
      'permissions':'Uburenganzira','responsibility':'Inshingano','manager access':'Uburenganzira bw’umuyobozi',
      'owner / admin':'Nyir’ubucuruzi / Ushinzwe ubuyobozi',
      'only an owner, admin or authorized manager can void sales.':'Guhagarika igurisha byemewe kuri nyir’ubucuruzi, ushinzwe ubuyobozi cyangwa umuyobozi wabiherewe uburenganzira gusa.'
    },
    fr:{
      'dashboard':'Accueil','home':'Accueil','sell':'Vendre','stock':'Stock','more':'Plus','record sale':'Enregistrer une vente','record a sale':'Enregistrer une vente',
      'records':'Registres','aibos command center':'Centre de gestion AIBOS',
      'add a new product':'Ajouter un nouveau produit','restock / reorder':'Réapprovisionner / recommander','customer invoice':'Facture client','supplier bill':'Facture fournisseur','suppliers & purchases':'Fournisseurs et achats','ai business insight':'Conseils commerciaux IA','return':'Retours',
      'ai advisor':'Conseiller IA','shericeri':'Shericeri','settings':'Paramètres',
    'revenue':'Chiffre d’affaires','receivables':'Créances clients','receivable':'Créance client','profit':'Bénéfice','profits':'Bénéfices','void':'Annuler','voided':'Annulée','favorite':'Favori','favorites':'Favoris','add products':'Ajouter des produits','add product':'Ajouter un produit','pending sync':'Synchronisation en attente','pending syncs':'Synchronisations en attente','devices added':'Appareils ajoutés','device added':'Appareil ajouté','ai priorities':'Priorités de l’IA','priority':'Priorité','audit trail':'Journal d’audit',
      'money':'Finances','inventory':'Stock','inventory / stock':'Stock / Inventaire',
      'products':'Produits','sales':'Ventes','expenses':'Dépenses','customers':'Clients',
      'suppliers':'Fournisseurs','purchases':'Achats','reports':'Rapports',
      'financial reports':'Rapports financiers','management reports':'Rapports de gestion',
      'report period':'Période du rapport','general ledger':'Grand livre','audit trail':'Journal d’audit',
      'team access & responsibilities':'Accès et responsabilités de l’équipe',
      'team members':'Membres de l’équipe','add team member':'Ajouter un membre',
      'refresh team':'Actualiser l’équipe','full name':'Nom complet',
      'username (optional)':'Nom d’utilisateur (facultatif)','email':'E-mail','phone':'Téléphone',
      'pin (6–8 digits)':'Code PIN (6 à 8 chiffres)','role':'Rôle','responsibilities':'Responsabilités',
      'cashier':'Caissier','inventory officer':'Responsable du stock','accountant':'Comptable',
      'manager':'Gestionnaire','admin':'Administrateur','custom':'Personnalisé',
      'owner':'Propriétaire','staff':'Employé',
      'view and record sales':'Consulter et enregistrer les ventes',
      'edit / void / delete sales':'Modifier, annuler ou supprimer les ventes',
      'view and manage inventory':'Consulter et gérer le stock',
      'view and manage expenses':'Consulter et gérer les dépenses',
      'view financial reports':'Consulter les rapports financiers',
      'manage accounting and finance':'Gérer la comptabilité et les finances',
      'manage customers':'Gérer les clients','manage suppliers and purchases':'Gérer les fournisseurs et les achats',
      'view audit trail':'Consulter le journal d’audit','manage team access':'Gérer les accès de l’équipe',
      'enable':'Activer','disable':'Désactiver','enabled':'Activé','disabled':'Désactivé',
      'active':'Actif','suspended':'Suspendu','save':'Enregistrer','cancel':'Annuler',
      'delete':'Supprimer','edit':'Modifier','update':'Mettre à jour','add':'Ajouter',
      'remove':'Retirer','search':'Rechercher','filter':'Filtrer','clear':'Effacer',
      'close':'Fermer','back':'Retour','refresh':'Actualiser','submit':'Soumettre',
      'confirm':'Confirmer','continue':'Continuer','sign out':'Se déconnecter',
      'sign in':'Se connecter','login':'Connexion','export backup':'Exporter une sauvegarde',
      'import backup':'Importer une sauvegarde','add sample products':'Ajouter des produits de démonstration',
      'business / merchant name':'Nom de l’entreprise / du commerce','primary category':'Catégorie principale',
      'tin number':'Numéro d’identification fiscale (TIN)','fiscal year':'Exercice fiscal',
      'country':'Pays','currency':'Devise','online':'En ligne','offline':'Hors ligne',
      'sync now':'Synchroniser maintenant','pending activity':'Activités en attente',
      'pending activities':'Activités en attente','offline status':'État hors ligne',
      'checking server…':'Vérification du serveur…','good morning':'Bonjour',
      'your business':'Votre commerce','revenue':'Chiffre d’affaires','profit':'Bénéfice',
      'net profit':'Bénéfice net','gross profit':'Marge brute','loss':'Perte',
      'cost of goods sold':'Coût des marchandises vendues','cogs':'Coût des ventes',
      'quantity':'Quantité','qty':'Qté','price':'Prix','selling price':'Prix de vente',
      'cost':'Coût','unit cost':'Coût unitaire','total':'Total','date':'Date',
      'today':'Aujourd’hui','this week':'Cette semaine','this month':'Ce mois-ci',
      'this year':'Cette année','custom range':'Période personnalisée','yearly':'Annuel',
      'daily':'Quotidien','weekly':'Hebdomadaire','monthly':'Mensuel',
      'top-selling products':'Produits les plus vendus','best-selling products':'Meilleures ventes',
      'highest-profit products':'Produits les plus rentables','inventory value':'Valeur du stock',
      'stock in':'Entrées de stock','stock out':'Sorties de stock','stock balance':'Stock disponible',
      'stock movement':'Mouvement de stock','stock movements':'Mouvements de stock',
      'received':'Réceptionné','adjustment':'Ajustement','write-off':'Mise au rebut',
      'customer return':'Retour client','reason':'Motif','reason required':'Motif obligatoire',
      'recorded by':'Enregistré par','created by':'Créé par','last updated':'Dernière mise à jour',
      'audit log':'Journal d’audit','activity history':'Historique des activités',
      'transaction':'Transaction','transactions':'Transactions','invoice':'Facture',
      'receipt':'Reçu','customer':'Client','product':'Produit','category':'Catégorie',
      'description':'Description','notes':'Notes','status':'Statut','amount':'Montant',
      'payment method':'Mode de paiement','cash':'Espèces','mobile money':'Mobile Money',
      'bank':'Banque','paid':'Payé','unpaid':'Impayé','low stock':'Stock faible',
      'reorder':'Réapprovisionner','expiry date':'Date d’expiration','expired':'Expiré',
      'save changes':'Enregistrer les modifications','confirm sale':'Confirmer la vente',
      'add product':'Ajouter un produit','edit product':'Modifier le produit',
      'delete product':'Supprimer le produit','void sale':'Annuler la vente',
      'void reason':'Motif d’annulation','are you sure?':'Êtes-vous sûr ?',
      'no data found':'Aucune donnée trouvée','no records found':'Aucun enregistrement trouvé',
      'loading…':'Chargement…','success':'Succès','error':'Erreur',
      'please try again.':'Veuillez réessayer.','required':'Obligatoire',
      'optional':'Facultatif','select':'Sélectionner','choose language':'Choisir la langue','choose app language':'Choisir la langue de l’application',
      'language / ururimi / langue':'Langue / Language / Ururimi',
    'tap to start talking with shericeri.':'Appuyez pour commencer à parler avec Shericeri.',
    'ikinyarwanda':'Kinyarwanda','anglais':'Anglais',
      'english':'Anglais','kinyarwanda':'Kinyarwanda','french':'Français',
      'continue to my business':'Accéder à mon commerce',
      'your data is stored in your supabase account, synced across devices.':'Vos données sont stockées dans votre compte et synchronisées entre vos appareils.',
      'create individual logins and assign each employee only the responsibilities and access they need.':'Créez un accès individuel pour chaque employé et attribuez uniquement les droits nécessaires.',
      'sales history':'Historique des ventes','expense history':'Historique des dépenses',
      'financial summary':'Résumé financier','cash flow':'Flux de trésorerie',
      'accounts receivable':'Comptes clients à recevoir','accounts payable':'Dettes fournisseurs',
      'trial balance':'Balance générale','balance sheet':'Bilan','income statement':'Compte de résultat',
      'journal entries':'Écritures comptables','check ledger integrity':'Vérifier l’intégrité du grand livre',
      'data':'Données','export':'Exporter','import':'Importer','team access':'Accès de l’équipe',
      'permissions':'Autorisations','responsibility':'Responsabilité','manager access':'Accès du gestionnaire',
      'owner / admin':'Propriétaire / Administrateur',
      'only an owner, admin or authorized manager can void sales.':'Seul le propriétaire, un administrateur ou un gestionnaire autorisé peut annuler une vente.'
    }
  };
  Object.assign(dictionaries.rw,{
    'welcome back':'Murakaza neza',
      'keep me logged in on this device':'Komeza winjiye kuri iki gikoresho','sign in to access your business workspace.':'Injira kugira ngo ukoreshe ubucuruzi bwawe.',
    'staff pin':'PIN y’umukozi','create account':'Fungura konti','password':'Ijambo ry’ibanga',
    'forgot password?':'Wibagiwe ijambo ry’ibanga?','forgot email?':'Wibagiwe imeyili?',
    'or continue with':'Cyangwa komeza ukoreshe','business account id':'Nimero ya konti y’ubucuruzi',
    'name, phone or email':'Izina, telefoni cyangwa imeyili','sign in as team member':'Injira nk’umukozi',
    'use the login details provided by your owner or admin.':'Koresha amakuru yo kwinjira wahawe na nyir’ubucuruzi cyangwa ushinzwe ubuyobozi.',
    'confirm password':'Emeza ijambo ry’ibanga','resend confirmation email':'Ongera wohereze imeyili yo kwemeza',
    'already have an account?':'Usanzwe ufite konti?','← back to sign in':'← Subira ku kwinjira',
    'reset your password':'Hindura ijambo ry’ibanga','send recovery link':'Ohereza umurongo wo kugarura konti',
    'choose a new password':'Hitamo ijambo ry’ibanga rishya','new password':'Ijambo ry’ibanga rishya',
    'confirm new password':'Emeza ijambo ry’ibanga rishya','set new password':'Shyiraho ijambo ry’ibanga rishya',
    'forgot your email?':'Wibagiwe imeyili yawe?','business name':'Izina ry’ubucuruzi',
    'reachable contact':'Telefoni cyangwa imeyili bikugeraho','submit recovery request':'Ohereza ubusabe bwo kugarura konti',
    'security check required by supabase auth.':'Hakenewe igenzura ry’umutekano rya Supabase.',
    'set up your business':'Shyiraho amakuru y’ubucuruzi','this profile powers your dashboard, accounting, inventory, forecasts and ai features.':'Aya makuru akoreshwa mu ncamake, ibaruramari, ububiko, igenamigambi n’imikorere ya AI.',
    'one business profile across the whole app':'Amakuru amwe y’ubucuruzi akoreshwa muri porogaramu yose',
    'your business knows itself.':'Ubu uzajya umenya uko ubucuruzi bwawe buhagaze.',
    'record sales and expenses, keep inventory current, and ask the ai what to do next. synced live to your account.':'Andika ibyagurishijwe n’amafaranga yakoreshejwe, uvugurure ububiko, kandi ubaze AI icyo wakora ubutaha. Amakuru abikwa kuri konti yawe.',
    'recent activity':'Ibikorwa biheruka','ai priorities':'Ibyo AI ibona ko byihutirwa',
    'every sale updates revenue and inventory.':'Buri gurisha rivugurura amafaranga yinjiye n’ibiri mu bubiko.',
    'selling price / unit (':'Igiciro cyo kugurisha kuri kimwe (','customer (optional)':'Umukiriya (si ngombwa)',
    '— anonymous —':'— Nta mukiriya wanditswe —','add to cart':'Shyira mu byo ngiye kugurisha',
    'voice entry':'Kwandikisha ijwi','sale cart':'Ibicuruzwa byo kugurisha',
    'add products to begin.':'Ongeramo ibicuruzwa kugira ngo utangire.','clear cart':'Siba ibyo wahisemo',
    'print last receipt':'Capisha inyemezabwishyu iheruka','sales history':'Amateka y’ibyagurishijwe',
    'view sales by':'Reba ibyagurishijwe ukurikije','all time':'Igihe cyose',
    'selected dates':'Amatariki wahisemo','from':'Guhera','apply dates':'Koresha aya matariki',
    'track stock and see what needs attention.':'Kurikirana ibiri mu bubiko n’ibikeneye kongerwa.',
    'add product':'Ongeraho igicuruzwa','product name':'Izina ry’igicuruzwa',
    'cost / unit (':'Ikiguzi cya kimwe (','current stock':'Umubare uri mu bubiko',
    'reorder level':'Umubare ntarengwa usaba kongera ibicuruzwa',
    'barcode (optional)':'Kode y’igicuruzwa (si ngombwa)',
    'expiration date (optional)':'Itariki ntarengwa yo gukoresha (si ngombwa)',
    'save product':'Bika igicuruzwa','take photo':'Fata ifoto','upload photo':'Shyiraho ifoto',
    'scan barcode':'Soma kode y’igicuruzwa','generate image':'Kora ifoto',
    'remove photo':'Kuraho ifoto','point your camera at the barcode…':'Rereza kamera kuri kode y’igicuruzwa…',
    'review before importing':'Banza ugenzure mbere yo kwinjiza','nothing has been saved yet. check this looks right, then confirm.':'Nta kintu kirabikwa. Banza urebe ko amakuru ari yo, hanyuma wemeze.',
    'confirm import':'Emeza kwinjiza','revenue by category':'Amafaranga yinjiye kuri buri cyiciro',
    'import / export':'Kwinjiza no kohereza amakuru','export your inventory to share or back up. import a spreadsheet, pdf, or a photo of a stock list — the ai reads and organizes it, and merges anything matching a product you already have instead of duplicating it.':'Ohereza urutonde rw’ibicuruzwa kugira ngo urusangize abandi cyangwa urubike. Ushobora no kwinjiza urupapuro rw’imibare, PDF cyangwa ifoto y’urutonde rw’ibicuruzwa; AI irabisoma ikabitegura, ikirinda kongera ibicuruzwa bisanzwe bihari.',
    'export csv':'Ohereza CSV','export excel':'Ohereza Excel','export ms word':'Ohereza Word',
    'export pdf':'Ohereza PDF','import csv / excel / pdf':'Injiza CSV / Excel / PDF','import photo':'Injiza ifoto',
    'keep business expenses separate from sales.':'Andika amafaranga yakoreshejwe ukwabyo, utayavanga n’ibyagurishijwe.',
    'transport':'Ingendo','rent':'Ubukode','utilities':'Amazi, umuriro n’izindi serivisi',
    'supplies':'Ibikoresho','add expense':'Andika amafaranga yakoreshejwe','discard':'Hagarika',
    'view expenses by':'Reba amafaranga yakoreshejwe ukurikije','optional — track individual customers when it’s useful. most sales can stay anonymous.':'Ushobora kwandika amakuru y’abakiriya igihe bikenewe. Si ngombwa kwandika umukiriya kuri buri gurisha.',
    'phone (optional)':'Telefoni (si ngombwa)','notes (optional)':'Ibisobanuro (si ngombwa)',
    'credit limit':'Umubare ntarengwa w’umwenda','add customer':'Ongeraho umukiriya','customer list':'Urutonde rw’abakiriya',
    'simple projections from your recent sales — not statistical modeling, just plain averages over your real history.':'Iteganyagihe rishingiye ku byagurishijwe vuba aha n’impuzandengo yabyo, si imibare y’ibihimbano.',
    'this week vs last week':'Iki cyumweru ugereranyije n’icyabanje',
    'restock soon (based on how fast items are actually selling)':'Ibicuruzwa ugomba kongera vuba (hashingiwe ku muvuduko bigurishwaho)',
    'ai business advisor':'Umujyanama wa AI mu bucuruzi',
    'ask questions about the business data recorded in this app.':'Baza ibibazo ku makuru y’ubucuruzi yanditse muri iyi porogaramu.',
    'connecting to the ai advisor…':'Turimo guhuza n’umujyanama wa AI…','connected to the ai advisor.':'Umujyanama wa AI yiteguye kugufasha.','pending activities':'Ibikorwa bitegereje koherezwa','waiting to sync':'Bitegereje koherezwa','needs attention':'Bisaba kugenzurwa','everything is synchronized.':'Amakuru yose yoherejwe neza.','waiting for retry':'Bitegereje kongera kugerageza',
    'hello! i’m your business advisor. ask me:':'Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza uti:',
    'how am i doing?':'Ubucuruzi bwanjye buhagaze bute?','what should i restock?':'Ni ibihe bicuruzwa nkwiye kongera?',
    'which products make the most profit?':'Ni ibihe bicuruzwa binyungura cyane?',
    'how much did i sell?':'Ninjije angahe mu byo nagurishije?','ask':'Baza',
    'tap to talk':'Kanda uvuge','talk':'Vuga','end':'Soza',
    'connecting…':'Turimo guhuza…','ready.':'Witeguye.','microphone input':'Ijwi ryinjira',
    'loading microphone devices…':'Turimo kureba mikoro zihari…',
    'choose the physical microphone. avoid stereo mix / loopback inputs.':'Hitamo mikoro ukoresha. Irinde amajwi ava muri mudasobwa (Stereo Mix / Loopback).',
    'test speaker':'Gerageza indangururamajwi','record test':'Fata amajwi y’igerageza',
    'stop':'Hagarika','play recording':'Tega amatwi amajwi wafashe',
    'whisper only':'Gerageza kumva ijwi gusa','test audio transport':'Gerageza kohereza amajwi',
    'clear':'Siba','web search: off':'Gushakisha kuri internet: ntibikora',
    'voice diagnostic':'Igenzura ry’ijwi','tap to start talking with shერiceri.':'Kanda utangire kuganira na Shericeri.',
    'records':'Ibyanditswe','keep the everyday records simple. choose what you want to manage.':'Andika amakuru y’ibanze mu buryo bworoshye. Hitamo ibyo ushaka gucunga.',
    'products, stock levels, imports and stock history.':'Ibicuruzwa, umubare wabyo mu bubiko, ibyinjijwe n’amateka yabyo.',
    'record and review business expenses.':'Andika kandi urebe amafaranga ubucuruzi bwakoresheje.',
    'customers, balances and purchase history.':'Abakiriya, imyenda n’amateka y’ibyo baguze.',
    'your ai-powered business control center. choose a business function.':'Aha ni ho ucungira ubucuruzi bwawe ukoresheje AI. Hitamo igice ushaka gukoresha.',
    'ai business insight':'Amakuru n’inama za AI ku bucuruzi','invoices, bills, payments, cash, tax and bookkeeping.':'Inyemezabuguzi, imyenda, ubwishyu, amafaranga, imisoro n’ibaruramari.',
    'sales trends, stock risk and practical forecasts.':'Uko igurisha rigenda, ibicuruzwa bishobora gushira n’iteganyagihe.',
    'financial statements and management reports.':'Raporo z’imari n’iz’ubuyobozi.','returns, refunds and discounts.':'Ibyagaruwe, gusubiza amafaranga no kugabanya ibiciro.',
    'ask shericeri what needs attention in your business.':'Baza Shericeri ibikeneye kwitabwaho mu bucuruzi bwawe.',
    'aibos is working from your records.':'AIBOS ikoresha amakuru wanditse.',
    'the numbers shown across the app come from the same business data, whether recorded online or offline.':'Imibare ubona muri porogaramu yose iva ku makuru amwe y’ubucuruzi, yaba yaranditswe internet ihari cyangwa idahari.',
    'procurement & suppliers':'Kugura ibicuruzwa n’abagemura','supplier name':'Izina ry’utanga ibicuruzwa',
    'payment terms':'Amasezerano yo kwishyura','add supplier':'Ongeraho utanga ibicuruzwa',
    'record purchase / restock':'Andika ibyo uguze / wongere ububiko','unit cost (':'Ikiguzi cya kimwe (',
    'due date (optional)':'Itariki ntarengwa yo kwishyura (si ngombwa)',
    'ordered':'Byatumijwe','record purchase':'Andika ibyo uguze',
    'cash & budget control':'Gucunga amafaranga na bije','movement':'Igikorwa',
    'cash in':'Amafaranga yinjiye','cash out':'Amafaranga yasohotse','transfer':'Kohereza amafaranga',
    'record cash movement':'Andika uko amafaranga yinjiye cyangwa yasohotse',
    'budget month':'Ukwezi kwa bije','budget (':'Bije (','set budget':'Shyiraho bije',
    'accounting & financial intelligence':'Ibaruramari n’isesengura ry’imari',
    'forecast & decision intelligence':'Iteganyagihe n’ifasha mu gufata ibyemezo',
    'ai command center':'Aho ucungira ubucuruzi ukoresheje AI',
    'ask for an ai business insight. online mode can use the cloud advisor; offline mode uses deterministic analysis of saved business data.':'Saba AI kugusesengurira ubucuruzi. Iyo internet ihari ikoresha umujyanama wo kuri murandasi; iyo idahari isesengura amakuru yabitswe kuri telefoni.',
    'analyze my business':'Sesengura ubucuruzi bwanjye','open ai advisor':'Fungura umujyanama wa AI',
    'simple bookkeeping: invoices, bills, payments, cash & bank, tax and recurring money — all backed by the double-entry ledger.':'Ibaruramari ryoroshye: inyemezabuguzi, imyenda, ubwishyu, amafaranga yo mu ntoki na banki, imisoro n’ibikorwa bisubiramo. Byose bishingiye ku ibaruramari ryandika impande zombi.',
    'rebuild accounting':'Ongera utegure ibaruramari','customer invoice':'Inyemezabuguzi y’umukiriya',
    'issue date':'Itariki yatangiweho','due date':'Itariki ntarengwa yo kwishyura',
    'product / description':'Igicuruzwa / ibisobanuro','unit price':'Igiciro cya kimwe',
    'tax rate':'Igipimo cy’umusoro','discount':'Igabanyirizwa','create invoice':'Kora inyemezabuguzi',
    'supplier bill':'Inyemezabuguzi y’utanga ibicuruzwa','create bill':'Kora inyandiko y’umwenda',
    'receive / make payment':'Kwakira / kwishyura amafaranga','payment type':'Ubwoko bw’ubwishyu',
    'customer payment received':'Amafaranga yakiriwe ku mukiriya','supplier payment':'Amafaranga yishyuwe utanga ibicuruzwa',
    'expense paid':'Amafaranga yakoreshejwe yishyuwe','other income':'Andi mafaranga yinjiye',
    'other expense':'Andi mafaranga yakoreshejwe','related invoice/bill':'Inyemezabuguzi ijyanye n’ubu bwishyu',
    'cash / bank account':'Konti y’amafaranga cyangwa banki','reference':'Nimero iranga inyandiko',
    'record payment':'Andika ubwishyu','cash & bank accounts':'Konti z’amafaranga na banki',
    'account name':'Izina rya konti','opening balance':'Amafaranga yari kuri konti itangiye',
    'add account':'Ongeraho konti','reconciliation records the last date you checked the account against its statement.':'Guhuza ibitabo byerekana itariki uheruka kugereranya konti n’inyandiko ya banki.',
    'tax rates':'Ibipimo by’imisoro','rate %':'Igipimo %','sales tax':'Umusoro ku byagurishijwe',
    'purchase tax':'Umusoro ku byo waguze','add tax rate':'Ongeraho igipimo cy’umusoro',
    'recurring transactions':'Ibikorwa bisubiramo','frequency':'Inshuro bikorwa',
    'next run':'Igihe bizongera gukorwa','save recurring':'Bika igikorwa gisubiramo',
    'run due now':'Kora ibitegereje ubu','opening balance & period lock':'Amafaranga yatangiranye na konti no gufunga igihe cy’ibaruramari',
    'normal balance':'Uko konti isanzwe ihagarara','debit':'Ideni (Debit)','credit':'Inguzanyo (Credit)',
    'opening date':'Itariki yo gutangira','lock transactions through':'Funga ibikorwa kugeza kuri',
    'post opening balance':'Andika amafaranga yatangiranye na konti','save period lock':'Bika igihe gifunze',
    'returns & adjustments':'Ibyagaruwe n’ikosora','record sales returns, purchase returns and explicit discounts without hiding them inside the books.':'Andika ibicuruzwa byagaruwe n’abakiriya cyangwa ibyo wasubije, hamwe n’igabanyirizwa ry’ibiciro, buri kimwe ukwacyo.',
    'sales return / refund':'Ibyagaruwe n’umukiriya / kumusubiza amafaranga',
    'purchase return':'Ibyo wasubije uwaguhaye ibicuruzwa','sales discount':'Igabanyirizwa ku bicuruzwa',
    'stock loss / write-off':'Ibicuruzwa byangiritse cyangwa byatakaye',
    'opening stock / stock increase':'Ububiko bw’ibanze / kongera ibicuruzwa',
    'inventory quantity returned':'Umubare w’ibicuruzwa byagaruwe mu bubiko',
    'record adjustment':'Andika ikosora','accounting reports are generated from the double-entry ledger.':'Raporo z’ibaruramari zikorwa hakurikijwe ibyanditswe mu bitabo by’ibaruramari.',
    'view by':'Reba ukurikije','all recorded dates':'Amatariki yose yanditswe',
    'profit & loss':'Inyungu n’igihombo','download':'Manura dosiye',
    'cash flow':'Uko amafaranga yinjira n’asohoka','trial balance':'Urutonde rw’uko konti zingana',
    'general ledger':'Igitabo gikuru cy’ibaruramari','merchant settings':'Igenamiterere ry’ubucuruzi',
    'your data is stored in your supabase account, synced across devices.':'Amakuru yawe abikwa kuri konti yawe kandi akoherezwa ku bikoresho ukoresha.',
    'your shericeri id:':'Nimero ya Shericeri yawe:','(say this number if you contact support)':'(Tanga iyi nimero uhamagaye ubufasha)',
    'deleted products stay in your sales history but disappear from the inventory list and sale form.':'Ibicuruzwa wasibye biguma mu mateka y’igurisha, ariko ntibigaragara ku rutonde rw’ububiko cyangwa aho wandikira igurisha.',
    'ai business os • supabase + groq backend • not a financial or lending decision engine.':'AIBOSX • Supabase na Groq • Ntabwo ari sisitemu ifata ibyemezo by’imari cyangwa inguzanyo.',
    '⌂ dashboard':'⌂ Incamake','＋ record sale':'＋ Andika igurisha','▦ records':'▦ Ibyanditswe',
    '◈ aibos command center':'◈ Igenzura ry’ubucuruzi','✦ ai advisor':'✦ Umujyanama wa AI',
    '🎙️ shericeri':'🎙️ Shericeri','⚙ settings':'⚙ Igenamiterere','+ record sale':'+ Andika igurisha',
    '📦 inventory / stock':'📦 Ububiko bw’ibicuruzwa','◉ expenses':'◉ Amafaranga yakoreshejwe',
    '☺ customers':'☺ Abakiriya','✦ ai business insight':'✦ Inama za AI ku bucuruzi',
    '💰 money':'💰 Amafaranga','📈 forecast':'📈 Iteganyagihe','▤ report':'▤ Raporo','↩ returns':'↩ Ibyagaruwe',
    '＋ add team member':'＋ Ongeraho umukozi','＋ add sample products':'＋ Ongeraho ibicuruzwa by’igerageza'
  });
  Object.assign(dictionaries.rw,{'add more products':'Ongeraho ibindi bicuruzwa','restock':'Kongera ibicuruzwa mu bubiko','expiry attention':'Ibyegereje kurangiza igihe','estimated profit':'Inyungu igereranijwe','estimated loss':'Igihombo kigereranijwe','best revenue product':'Igicuruzwa cyinjije amafaranga menshi','choose another product, then tap add to cart.':'Hitamo ikindi gicuruzwa, hanyuma ukande Shyira mu byo ngiye kugurisha.','sale captured. saving securely…':'Igurisha ryafashwe. Turibika neza…','sale saved. syncing to your account…':'Igurisha ribitswe. Turimo kurihuza na konti yawe…'});
  Object.assign(dictionaries.fr,{'add more products':'Ajouter d’autres produits','restock':'Réapprovisionnement','expiry attention':'Attention aux dates d’expiration','estimated profit':'Bénéfice estimé','estimated loss':'Perte estimée','best revenue product':'Produit générant le plus de chiffre d’affaires','choose another product, then tap add to cart.':'Choisissez un autre produit, puis appuyez sur Ajouter au panier.','sale captured. saving securely…':'Vente enregistrée. Enregistrement sécurisé…','sale saved. syncing to your account…':'Vente enregistrée. Synchronisation avec votre compte…'});
  Object.assign(dictionaries.fr,{
    'welcome back':'Bon retour',
      'keep me logged in on this device':'Rester connecté sur cet appareil','sign in to access your business workspace.':'Connectez-vous pour accéder à votre espace de travail.',
    'staff pin':'Code PIN de l’employé','create account':'Créer un compte','password':'Mot de passe',
    'forgot password?':'Mot de passe oublié ?','forgot email?':'E-mail oublié ?',
    'or continue with':'Ou continuer avec','business account id':'Identifiant du compte professionnel',
    'name, phone or email':'Nom, téléphone ou e-mail','sign in as team member':'Se connecter comme membre de l’équipe',
    'use the login details provided by your owner or admin.':'Utilisez les identifiants fournis par le propriétaire ou l’administrateur.',
    'confirm password':'Confirmer le mot de passe','resend confirmation email':'Renvoyer l’e-mail de confirmation',
    'already have an account?':'Vous avez déjà un compte ?','← back to sign in':'← Retour à la connexion',
    'reset your password':'Réinitialiser votre mot de passe','send recovery link':'Envoyer le lien de récupération',
    'choose a new password':'Choisir un nouveau mot de passe','new password':'Nouveau mot de passe',
    'confirm new password':'Confirmer le nouveau mot de passe','set new password':'Définir le nouveau mot de passe',
    'forgot your email?':'Vous avez oublié votre e-mail ?','business name':'Nom de l’entreprise',
    'reachable contact':'Coordonnée joignable','submit recovery request':'Envoyer la demande de récupération',
    'security check required by supabase auth.':'Vérification de sécurité requise par Supabase Auth.',
    'set up your business':'Configurer votre commerce',
    'this profile powers your dashboard, accounting, inventory, forecasts and ai features. country and currency are required.':'Ces informations alimentent votre tableau de bord, la comptabilité, le stock, les prévisions et les fonctions IA. Le pays et la devise sont obligatoires.',
    'one business profile across the whole app':'Un seul profil commercial dans toute l’application',
    'your business knows itself.':'Votre commerce garde le cap.',
    'record sales and expenses, keep inventory current, and ask the ai what to do next. synced live to your account.':'Enregistrez les ventes et les dépenses, mettez le stock à jour et demandez à l’IA quoi faire ensuite. Les données sont synchronisées avec votre compte.',
    'recent activity':'Activité récente','ai priorities':'Priorités de l’IA',
    'every sale updates revenue and inventory.':'Chaque vente met à jour le chiffre d’affaires et le stock.',
    'selling price / unit (':'Prix de vente / unité (','customer (optional)':'Client (facultatif)',
    '— anonymous —':'— Anonyme —','add to cart':'Ajouter au panier','voice entry':'Saisie vocale',
    'sale cart':'Panier de vente','add products to begin.':'Ajoutez des produits pour commencer.',
    'clear cart':'Vider le panier','print last receipt':'Imprimer le dernier reçu',
    'view sales by':'Afficher les ventes par','all time':'Depuis le début',
    'selected dates':'Dates sélectionnées','from':'Du','apply dates':'Appliquer les dates',
    'track stock and see what needs attention.':'Suivez le stock et repérez les articles à réapprovisionner.',
    'add product':'Ajouter un produit','product name':'Nom du produit','cost / unit (':'Coût / unité (',
    'current stock':'Stock actuel','reorder level':'Seuil de réapprovisionnement',
    'barcode (optional)':'Code-barres (facultatif)','expiration date (optional)':'Date d’expiration (facultatif)',
    'save product':'Enregistrer le produit','take photo':'Prendre une photo','upload photo':'Importer une photo',
    'scan barcode':'Scanner le code-barres','generate image':'Générer une image',
    'remove photo':'Supprimer la photo','point your camera at the barcode…':'Pointez votre caméra vers le code-barres…',
    'review before importing':'Vérifier avant l’importation',
    'nothing has been saved yet. check this looks right, then confirm.':'Rien n’a encore été enregistré. Vérifiez les informations puis confirmez.',
    'confirm import':'Confirmer l’importation','revenue by category':'Chiffre d’affaires par catégorie',
    'import / export':'Importation / Exportation',
    'export your inventory to share or back up. import a spreadsheet, pdf, or a photo of a stock list — the ai reads and organizes it, and merges anything matching a product you already have instead of duplicating it.':'Exportez votre inventaire pour le partager ou le sauvegarder. Importez un tableur, un PDF ou une photo de liste de stock : l’IA lit et organise les données et évite les doublons.',
    'export csv':'Exporter CSV','export excel':'Exporter Excel','export ms word':'Exporter MS Word',
    'export pdf':'Exporter PDF','import csv / excel / pdf':'Importer CSV / Excel / PDF','import photo':'Importer une photo',
    'keep business expenses separate from sales.':'Séparez les dépenses professionnelles des ventes.',
    'transport':'Transport','rent':'Loyer','utilities':'Eau, électricité et services',
    'supplies':'Fournitures','add expense':'Ajouter une dépense','discard':'Abandonner',
    'view expenses by':'Afficher les dépenses par',
    'optional — track individual customers when it’s useful. most sales can stay anonymous.':'Suivez les clients individuellement lorsque cela est utile. La plupart des ventes peuvent rester anonymes.',
    'phone (optional)':'Téléphone (facultatif)','notes (optional)':'Notes (facultatif)',
    'credit limit':'Limite de crédit','add customer':'Ajouter un client','customer list':'Liste des clients',
    'simple projections from your recent sales — not statistical modeling, just plain averages over your real history.':'Des projections simples basées sur vos ventes récentes et leurs moyennes réelles, sans modèle statistique.',
    'this week vs last week':'Cette semaine par rapport à la semaine dernière',
    'restock soon (based on how fast items are actually selling)':'Réapprovisionnement prochain (selon la vitesse réelle des ventes)',
    'ai business advisor':'Conseiller commercial IA','ask questions about the business data recorded in this app.':'Posez des questions sur les données commerciales enregistrées dans cette application.',
    'connecting to the ai advisor…':'Connexion au conseiller IA…','connected to the ai advisor.':'Le conseiller IA est prêt à vous aider.','pending activities':'Opérations en attente de synchronisation','waiting to sync':'En attente de synchronisation','needs attention':'À vérifier','everything is synchronized.':'Toutes les données sont synchronisées.','waiting for retry':'Nouvelle tentative en attente',
    'hello! i’m your business advisor. ask me:':'Bonjour ! Je suis votre conseiller commercial. Demandez-moi :',
    'how am i doing?':'Comment se porte mon commerce ?','what should i restock?':'Quels produits dois-je réapprovisionner ?',
    'which products make the most profit?':'Quels produits génèrent le plus de bénéfices ?',
    'how much did i sell?':'Quel est le montant de mes ventes ?','ask':'Demander',
    'tap to talk':'Appuyez pour parler','talk':'Parler','end':'Terminer',
    'connecting…':'Connexion…','ready.':'Prêt.','microphone input':'Entrée microphone',
    'loading microphone devices…':'Chargement des microphones…',
    'choose the physical microphone. avoid stereo mix / loopback inputs.':'Choisissez le microphone physique. Évitez les entrées Stereo Mix / Loopback.',
    'test speaker':'Tester le haut-parleur','record test':'Enregistrer un test','stop':'Arrêter',
    'play recording':'Écouter l’enregistrement','whisper only':'Tester Whisper uniquement',
    'test audio transport':'Tester le transfert audio','clear':'Effacer',
    'web search: off':'Recherche Web : désactivée','voice diagnostic':'Diagnostic vocal',
    'records':'Registres','keep the everyday records simple. choose what you want to manage.':'Gardez les opérations courantes simples. Choisissez ce que vous souhaitez gérer.',
    'products, stock levels, imports and stock history.':'Produits, niveaux de stock, importations et historique du stock.',
    'record and review business expenses.':'Enregistrez et consultez les dépenses professionnelles.',
    'customers, balances and purchase history.':'Clients, soldes et historique des achats.',
    'your ai-powered business control center. choose a business function.':'Votre centre de gestion commerciale assisté par IA. Choisissez une fonction.',
    'ai business insight':'Analyse commerciale par IA','invoices, bills, payments, cash, tax and bookkeeping.':'Factures, paiements, espèces, banque, taxes et comptabilité.',
    'sales trends, stock risk and practical forecasts.':'Tendances des ventes, risques de rupture et prévisions pratiques.',
    'financial statements and management reports.':'États financiers et rapports de gestion.',
    'returns, refunds and discounts.':'Retours, remboursements et remises.',
    'ask shericeri what needs attention in your business.':'Demandez à Shericeri ce qui mérite votre attention.',
    'aibos is working from your records.':'AIBOS analyse vos registres.',
    'the numbers shown across the app come from the same business data, whether recorded online or offline.':'Les chiffres affichés dans l’application proviennent des mêmes données commerciales, qu’elles aient été saisies en ligne ou hors ligne.',
    'procurement & suppliers':'Approvisionnement et fournisseurs','supplier name':'Nom du fournisseur',
    'payment terms':'Conditions de paiement','add supplier':'Ajouter un fournisseur',
    'record purchase / restock':'Enregistrer un achat / réapprovisionner','unit cost (':'Coût unitaire (',
    'due date (optional)':'Date d’échéance (facultatif)','ordered':'Commandé','record purchase':'Enregistrer l’achat',
    'cash & budget control':'Gestion de trésorerie et budget','movement':'Mouvement',
    'cash in':'Entrée de trésorerie','cash out':'Sortie de trésorerie','transfer':'Transfert',
    'record cash movement':'Enregistrer un mouvement de trésorerie',
    'budget month':'Mois budgétaire','budget (':'Budget (','set budget':'Définir le budget',
    'accounting & financial intelligence':'Comptabilité et analyse financière',
    'forecast & decision intelligence':'Prévisions et aide à la décision',
    'ai command center':'Centre de commande IA',
    'ask for an ai business insight. online mode can use the cloud advisor; offline mode uses deterministic analysis of saved business data.':'Demandez une analyse commerciale à l’IA. En ligne, l’application utilise le conseiller cloud ; hors ligne, elle analyse les données enregistrées.',
    'analyze my business':'Analyser mon commerce','open ai advisor':'Ouvrir le conseiller IA',
    'simple bookkeeping: invoices, bills, payments, cash & bank, tax and recurring money — all backed by the double-entry ledger.':'Comptabilité simplifiée : factures, paiements, caisse, banque, taxes et opérations récurrentes, appuyés par une comptabilité en partie double.',
    'rebuild accounting':'Reconstruire la comptabilité','customer invoice':'Facture client',
    'issue date':'Date d’émission','due date':'Date d’échéance','product / description':'Produit / description',
    'unit price':'Prix unitaire','tax rate':'Taux de taxe','discount':'Remise','create invoice':'Créer une facture',
    'supplier bill':'Facture fournisseur','create bill':'Créer une facture fournisseur',
    'receive / make payment':'Recevoir / effectuer un paiement','payment type':'Type de paiement',
    'customer payment received':'Paiement client reçu','supplier payment':'Paiement fournisseur',
    'expense paid':'Dépense payée','other income':'Autre revenu','other expense':'Autre dépense',
    'related invoice/bill':'Facture associée','cash / bank account':'Compte de caisse / banque',
    'reference':'Référence','record payment':'Enregistrer le paiement',
    'cash & bank accounts':'Comptes de caisse et bancaires','account name':'Nom du compte',
    'opening balance':'Solde initial','add account':'Ajouter un compte',
    'reconciliation records the last date you checked the account against its statement.':'Le rapprochement indique la dernière date de vérification du compte avec son relevé.',
    'tax rates':'Taux de taxe','rate %':'Taux %','sales tax':'Taxe sur les ventes',
    'purchase tax':'Taxe sur les achats','add tax rate':'Ajouter un taux de taxe',
    'recurring transactions':'Opérations récurrentes','frequency':'Fréquence','next run':'Prochaine exécution',
    'save recurring':'Enregistrer la récurrence','run due now':'Exécuter les opérations dues',
    'opening balance & period lock':'Solde initial et clôture de période',
    'normal balance':'Solde normal','debit':'Débit','credit':'Crédit',
    'opening date':'Date d’ouverture','lock transactions through':'Verrouiller les opérations jusqu’au',
    'post opening balance':'Comptabiliser le solde initial','save period lock':'Enregistrer la clôture',
    'returns & adjustments':'Retours et ajustements',
    'record sales returns, purchase returns and explicit discounts without hiding them inside the books.':'Enregistrez séparément les retours de ventes, les retours d’achats et les remises, sans les masquer dans les écritures.',
    'sales return / refund':'Retour de vente / remboursement','purchase return':'Retour fournisseur',
    'sales discount':'Remise sur vente','stock loss / write-off':'Perte de stock / mise au rebut',
    'opening stock / stock increase':'Stock initial / augmentation du stock',
    'inventory quantity returned':'Quantité remise en stock','record adjustment':'Enregistrer l’ajustement',
    'accounting reports are generated from the double-entry ledger.':'Les rapports comptables sont générés à partir du grand livre en partie double.',
    'view by':'Afficher par','all recorded dates':'Toutes les dates enregistrées',
    'profit & loss':'Compte de résultat','download':'Télécharger',
    'cash flow':'Flux de trésorerie','trial balance':'Balance générale',
    'general ledger':'Grand livre','merchant settings':'Paramètres du commerce',
    'your shericeri id:':'Votre identifiant Shericeri :',
    '(say this number if you contact support)':'(Communiquez ce numéro au support)',
    'deleted products stay in your sales history but disappear from the inventory list and sale form.':'Les produits supprimés restent dans l’historique des ventes, mais disparaissent de la liste de stock et du formulaire de vente.',
    'ai business os • supabase + groq backend • not a financial or lending decision engine.':'AIBOSX • Backend Supabase + Groq • Ne constitue pas un moteur de décision financière ou de crédit.',
    '⌂ dashboard':'⌂ Tableau de bord','＋ record sale':'＋ Enregistrer une vente','▦ records':'▦ Registres',
    '◈ aibos command center':'◈ Centre de gestion AIBOS','✦ ai advisor':'✦ Conseiller IA',
    '🎙️ shericeri':'🎙️ Shericeri','⚙ settings':'⚙ Paramètres','+ record sale':'+ Enregistrer une vente',
    '📦 inventory / stock':'📦 Stock / Inventaire','◉ expenses':'◉ Dépenses','☺ customers':'☺ Clients',
    '✦ ai business insight':'✦ Analyse commerciale IA','💰 money':'💰 Finances',
    '📈 forecast':'📈 Prévisions','▤ report':'▤ Rapports','↩ returns':'↩ Retours',
    '＋ add team member':'＋ Ajouter un membre','＋ add sample products':'＋ Ajouter des produits de démonstration'
  });
  Object.assign(dictionaries.rw,{
    'more':'Ibindi','customers, suppliers, reports and business settings.':'Abakiriya, abaranguza, raporo n’igenamiterere ry’ubucuruzi.',
    '📦 suppliers & purchases':'📦 Abaranguza n’ibyaguzwe',
    'abaranguza, supplier details, purchases and restocking.':'Abaranguza, amakuru yabo, ibyo waguze no kongera ibicuruzwa mu bubiko.',
    'aibos command center':'Igenzura ry’ubucuruzi AIBOS',
    'your ai-powered business control center. choose a business function.':'Aho ucungira ibikorwa by’ubucuruzi ukoresheje AI. Hitamo igikorwa ushaka.',
    'advanced business tools and management controls.':'Ibikoresho by’inyongera byo gucunga no kugenzura ubucuruzi.',
    'suppliers & purchases':'Abaranguza n’ibyaguzwe','procurement & suppliers':'Kugura no gucunga abaranguza',
    'record purchase / restock':'Andika ibyo uguze cyangwa wongere ibicuruzwa mu bubiko',
    'good morning,':'Mwaramutse,','good afternoon,':'Mwiriwe,','good evening,':'Umugoroba mwiza,','good night,':'Ijoro ryiza,'
  });
  Object.assign(dictionaries.fr,{
    'more':'Plus','customers, suppliers, reports and business settings.':'Clients, fournisseurs, rapports et paramètres de l’entreprise.',
    '📦 suppliers & purchases':'📦 Fournisseurs et achats',
    'abaranguza, supplier details, purchases and restocking.':'Fournisseurs, leurs coordonnées, achats et réapprovisionnement.',
    'aibos command center':'Centre de pilotage AIBOS',
    'your ai-powered business control center. choose a business function.':'Votre centre de pilotage intelligent. Choisissez une fonction.',
    'advanced business tools and management controls.':'Outils avancés et contrôles de gestion de l’entreprise.',
    'suppliers & purchases':'Fournisseurs et achats','procurement & suppliers':'Achats et fournisseurs',
    'record purchase / restock':'Enregistrer un achat / réapprovisionner',
    'good morning,':'Bonjour,','good afternoon,':'Bon après-midi,','good evening,':'Bonsoir,','good night,':'Bonne nuit,'
  });
  Object.assign(dictionaries.rw,{
    'manage supplier details, record purchases and restock products.':'Cunga amakuru y’abaranguza, andika ibyo uguze kandi wongere ibicuruzwa mu bubiko.',
    'customer details, balances and purchase history.':'Amakuru y’abakiriya, imyenda yabo n’amateka y’ibyo baguze.',
    'record and review business expenses.':'Andika kandi usuzume amafaranga yakoreshejwe mu bucuruzi.',
    'sales, profit, cash flow and financial statements.':'Ibyagurishijwe, inyungu, uko amafaranga yinjira n’asohoka na raporo z’imari.',
    'business profile, language and app preferences.':'Amakuru y’ubucuruzi, ururimi n’imiterere ya porogaramu.',
    'ask questions about your recorded business activity.':'Baza ibibazo ku bikorwa by’ubucuruzi wanditse.',
    'talk to your business assistant.':'Ganira n’umufasha wawe mu bucuruzi.',
    'invoices, bills, payments, cash, tax and bookkeeping.':'Inyemezabuguzi, fagitire, ubwishyu, amafaranga, imisoro n’ibaruramari.',
    'sales trends, stock risk and practical forecasts.':'Imigendekere y’igurisha, ibyago by’ububiko n’iteganyagihe.',
    'returns, refunds and discounts.':'Ibyagaruwe, gusubiza amafaranga n’igabanyirizwa.',
    'ask shericeri what needs attention in your business.':'Baza Shericeri ibikwiye kwitabwaho mu bucuruzi bwawe.',
    'supplier name':'Izina ry’uwuranguza','payment terms':'Amasezerano yo kwishyura','cash / 30 days':'Amafaranga ako kanya / iminsi 30',
    'add supplier':'Ongeraho umuranguza','supplier optional':'Umuranguza (si ngombwa)','unit cost':'Igiciro kuri kimwe',
    'due date (optional)':'Itariki ntarengwa (si ngombwa)','record purchase':'Andika ibyo uguze','no suppliers yet.':'Nta muranguza urashyirwamo.',
    'no purchases recorded.':'Nta byo waguze birandikwa.','supplier spend':'Amafaranga yakoreshejwe ku baranguza',
    'purchase / restock':'Kugura / kongera ibicuruzwa mu bubiko'
  });
  Object.assign(dictionaries.fr,{
    'manage supplier details, record purchases and restock products.':'Gérez les fournisseurs, enregistrez les achats et réapprovisionnez les produits.',
    'customer details, balances and purchase history.':'Coordonnées des clients, soldes et historique des achats.',
    'record and review business expenses.':'Enregistrez et consultez les dépenses de l’entreprise.',
    'sales, profit, cash flow and financial statements.':'Ventes, bénéfices, flux de trésorerie et états financiers.',
    'business profile, language and app preferences.':'Profil de l’entreprise, langue et préférences de l’application.',
    'ask questions about your recorded business activity.':'Posez des questions sur les activités enregistrées de votre entreprise.',
    'talk to your business assistant.':'Discutez avec votre assistante commerciale.',
    'invoices, bills, payments, cash, tax and bookkeeping.':'Factures, paiements, trésorerie, impôts et comptabilité.',
    'sales trends, stock risk and practical forecasts.':'Tendances des ventes, risques de stock et prévisions pratiques.',
    'returns, refunds and discounts.':'Retours, remboursements et remises.',
    'ask shericeri what needs attention in your business.':'Demandez à Shericeri ce qui mérite votre attention dans l’entreprise.',
    'supplier name':'Nom du fournisseur','payment terms':'Conditions de paiement','cash / 30 days':'Comptant / 30 jours',
    'add supplier':'Ajouter un fournisseur','supplier optional':'Fournisseur (facultatif)','unit cost':'Coût unitaire',
    'due date (optional)':'Date d’échéance (facultatif)','record purchase':'Enregistrer l’achat','no suppliers yet.':'Aucun fournisseur pour le moment.',
    'no purchases recorded.':'Aucun achat enregistré.','supplier spend':'Dépenses fournisseurs',
    'purchase / restock':'Achat / réapprovisionnement'
  });
  const phraseFragments={
    rw:[
      ["Restock","Rangura"],["restock","Rangura"],["Favorite","gikunzwe"],["favorite","gikunzwe"],["Health","irahagije"],["health","irahagije"],["Add new product","Ongeramo Igicuruzwa gishya"],["add new product","Ongeramo Igicuruzwa gishya"],["Update/add product","hindura/ongeramo"],["update/add product","hindura/ongeramo"],["Download","dawunilodi"],["download","dawunilodi"],["Export","dawunilodi"],["export","dawunilodi"],["Import","Shyiramo"],["import","Shyiramo"],["Suppliers","Abaranguza"],["suppliers","Abaranguza"],["Supplier","uranguza"],["supplier","uranguza"],["Time","igihe"],["time","igihe"],["View details","reba detaye"],["view details","reba detaye"],["Low stock items","Sitoke nke"],["low stock items","Sitoke nke"],
      ["Confirm sale?","Emeza igurisha?"],["Sale confirmed.","Igurisha ryemejwe."],
      ["Receipt ","Inyemezabwishyu "],[" is ready to print."," yiteguye gucapwa."],
      ["Enter the reason for voiding this sale (required):","Andika impamvu yo guhagarika iri gurisha (birakenewe):"],
      ["A clear void reason is required.","Ugomba kwandika neza impamvu yo guhagarika igurisha."],
      ["You do not have permission to record sales.","Ntabwo wemerewe kwandika ibyagurishijwe."],
      ["Only an Owner, Admin or authorized Manager can void sales.","Guhagarika igurisha byemewe kuri nyir’ubucuruzi, ushinzwe ubuyobozi cyangwa umuyobozi wabiherewe uburenganzira gusa."],
      ["Not enough stock for ","Nta bicuruzwa bihagije mu bubiko kuri "],
      ["Check each product, quantity and selling price.","Reba neza igicuruzwa, umubare n’igiciro cyo kugurisha."],
      ["You have sold ","Umaze kugurisha ibifite agaciro ka "],
      [" so far, across "," kugeza ubu, mu bikorwa byo kugurisha "],
      [" transactions.","."],["Your total expenses are ","Amafaranga yose wakoresheje ni "],
      ["Top restock priority: ","Ibyo ugomba kongera mu bubiko mbere ni: "],
      ["There are no products to add.","Nta bicuruzwa byo kongeraho bihari."],
      ["Are you sure you want to delete ","Urashaka koko gusiba "],
      ["? This cannot be undone.","? Ibi ntibishobora gusubizwa inyuma."],
      ["Sale captured. Saving securely…","Igurisha ryafashwe. Turibika neza…"],
      ["Sale saved. Syncing to your account…","Igurisha ribitswe. Turimo kurihuza na konti yawe…"],
      ["Search sales by product, customer, amount or date","Shakisha igurisha ukoresheje igicuruzwa, umukiriya, amafaranga cyangwa itariki"],
      ["Search products by name, category or barcode","Shakisha ibicuruzwa ukoresheje izina, icyiciro cyangwa kode"]
    ],
    fr:[
      ["Confirm sale?","Confirmer la vente ?"],["Sale confirmed.","Vente confirmée."],
      ["Receipt ","Reçu "],[" is ready to print."," prêt à être imprimé."],
      ["Enter the reason for voiding this sale (required):","Indiquez le motif d’annulation de cette vente (obligatoire) :"],
      ["A clear void reason is required.","Un motif d’annulation précis est obligatoire."],
      ["You do not have permission to record sales.","Vous n’avez pas l’autorisation d’enregistrer des ventes."],
      ["Only an Owner, Admin or authorized Manager can void sales.","Seul le propriétaire, un administrateur ou un gestionnaire autorisé peut annuler des ventes."],
      ["Not enough stock for ","Stock insuffisant pour "],
      ["Check each product, quantity and selling price.","Vérifiez chaque produit, la quantité et le prix de vente."],
      ["You've sold ","Vous avez réalisé "],[" so far, across "," à ce jour, sur "],
      [" transactions."," transactions."],["Your total expenses are ","Le total de vos dépenses est de "],
      ["Top restock priority: ","Priorité de réapprovisionnement : "],
      ["There are no products to add.","Aucun produit à ajouter."],
      ["Are you sure you want to delete ","Voulez-vous vraiment supprimer "],
      ["? This cannot be undone."," ? Cette action est irréversible."],
      ["Sale captured. Saving securely…","Vente enregistrée. Enregistrement sécurisé…"],
      ["Sale saved. Syncing to your account…","Vente enregistrée. Synchronisation avec votre compte…"],
      ["Search sales by product, customer, amount or date","Rechercher les ventes par produit, client, montant ou date"],
      ["Search products by name, category or barcode","Rechercher les produits par nom, catégorie ou code-barres"]
    ]
  };
  Object.assign(dictionaries.rw,{
    'email confirmation may be required before first sign-in. if the message does not arrive, check spam or resend it.':'Kugira ngo winjire bwa mbere, ushobora gusabwa kwemeza imeyili. Niba ubutumwa butagezeho, reba muri Spam cyangwa wongere wohereze.',
    'enter the email on your account and we’ll send a secure recovery link.':'Andika imeyili ukoresha kuri konti yawe, twohereze umurongo wizewe wo kugarura konti.',
    'create a new password for your account.':'Shyiraho ijambo ry’ibanga rishya rya konti yawe.',
    'for security, shericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Kubera umutekano, Shericeri ntigaragaza imeyili ya konti muri browser. Banza urebe aho ubika amagambo y’ibanga cyangwa konti zabitswe muri browser. Niba utayibonye, ohereza ubusabe ukoresheje amakuru y’ubucuruzi bwawe.',
    'support can verify the request against your business record. this form does not reveal the stored account email.':'Itsinda ry’ubufasha rishobora kugenzura ubusabe bwawe rigereranyije n’amakuru y’ubucuruzi. Iyi fomu ntigaragaza imeyili ibitse kuri konti.',
    'this profile powers your dashboard, accounting, inventory, forecasts and ai features. country and currency are required.':'Aya makuru akoreshwa mu ncamake y’ubucuruzi, ibaruramari, ububiko, iteganyagihe n’imikorere ya AI. Igihugu n’ifaranga ni ngombwa.',
    'tin':'Nimero y’isoresha','(optional)':'(si ngombwa)','shericeri id':'Nimero ya Shericeri',
    'reachable contact':'Telefoni cyangwa imeyili bikugeraho','forecast':'Iteganyagihe',
    'name':'Izina','supplier':'Utanga ibicuruzwa','type':'Ubwoko','account':'Konti',
    'opening amount':'Amafaranga yatangiranye na konti','amount (':'Amafaranga (',
    'food & grocery':'Ibiribwa n’ibikoresho byo mu rugo','cosmetics & beauty':'Amavuta n’ibikoresho by’ubwiza',
    'clothing & shoes':'Imyenda n’inkweto','phone accessories':'Ibikoresho bya telefoni','other':'Ibindi',
    '🟢 online':'🟢 Internet irakora','＋ add to cart':'＋ Shyira mu byo ngiye kugurisha',
    '🎙 voice entry':'🎙 Kwandikisha ukoresheje ijwi','+ add product':'+ Ongeraho igicuruzwa',
    '📷 take photo':'📷 Fata ifoto','🖼 upload photo':'🖼 Shyiraho ifoto',
    '📊 scan barcode':'📊 Soma kode y’igicuruzwa','🎨 generate image':'🎨 Kora ifoto',
    '🎙 voice':'🎙 Ijwi','⇩ import / export':'⇩ Kwinjiza / kohereza amakuru',
    'optional — track individual customers when it’s useful. most sales can stay anonymous.':'Si ngombwa—andika amakuru ya buri mukiriya igihe bikenewe. Ushobora kugurisha utanditse umukiriya.',
    "optional — track individual customers when it's useful. most sales can stay anonymous.":'Si ngombwa—andika amakuru ya buri mukiriya igihe bikenewe. Ushobora kugurisha utanditse umukiriya.',
    "hello! i'm your business advisor. ask me:":'Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza uti:',
    '🔧 shericeri voice diagnostic':'🔧 Igenzura ry’ijwi rya Shericeri',
    'this temporary test isolates browser audio transport to the advisor function. it does not call groq, ai, tts, or change your business data.':'Iri gerageza rireba gusa uko amajwi ava muri browser ajya ku mujyanama. Ntirikoresha Groq, AI cyangwa TTS, kandi ntirihindura amakuru y’ubucuruzi bwawe.',
    '🎙️ microphone input':'🎙️ Ijwi ryinjira','🔊 test speaker':'🔊 Gerageza indangururamajwi',
    '🎙 record test':'🎙 Fata amajwi y’igerageza','⏹ stop':'⏹ Hagarika',
    '▶ play recording':'▶ Tega amatwi amajwi wafashe','📝 whisper only':'📝 Gerageza kumva ijwi gusa',
    '🧪 test audio transport':'🧪 Gerageza kohereza amajwi','🔍 web search: off':'🔍 Gushakisha kuri internet: ntibikora',
    '🔧 voice diagnostic':'🔧 Igenzura ry’ijwi','ask shericeri what needs attention in your business.':'Baza Shericeri ibikeneye kwitabwaho mu bucuruzi bwawe.',
    '↻ rebuild accounting':'↻ Ongera utegure ibaruramari','✓ check ledger integrity':'✓ Genzura niba ibaruramari ritunganye',
    '⇩ download':'⇩ Manura dosiye','🎙️ talk':'🎙️ Vuga',
    'voice is language-locked: shericeri speaks one selected language at a time. english and french use android/browser tts; kinyarwanda requires the local sherpa-onnx tts bridge for spoken output on devices without a kinyarwanda voice.':'Ururimi Shericeri ivugamo rutoranywa ukwabwo. Icyongereza n’Igifaransa bikoresha ijwi rya telefoni cyangwa browser. Kugira ngo ivuge Ikinyarwanda, ibikoresho bidafite ijwi ry’Ikinyarwanda bisaba porogaramu y’ijwi ya Sherpa-ONNX.',
    'v13.0 offline-first: merchant data + memory + customers + forecasting foundation; english/french continue online/offline where device engines are available; kinyarwanda offline voice uses the installed platform voice bridge (android, iphone/ipad, windows, or another supported native host) and local merchant data.':'V13.0 ikora no nta internet: amakuru y’ubucuruzi, abakiriya n’iteganyagihe bibikwa kuri telefoni. Icyongereza n’Igifaransa bikoresha amajwi aboneka ku gikoresho. Ijwi ry’Ikinyarwanda ridakoresha internet risaba ijwi rya Sherpa-ONNX ryashyizwe ku gikoresho.',
    'sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let’s talk.':'Shericeri aragufasha mu micungire y’amafaranga, ibaruramari n’ubucuruzi. Kanda mikoro tuganire.'
  });
  Object.assign(dictionaries.fr,{
    'email confirmation may be required before first sign-in. if the message does not arrive, check spam or resend it.':'Une confirmation de votre e-mail peut être nécessaire lors de la première connexion. Si le message n’arrive pas, vérifiez les courriers indésirables ou renvoyez-le.',
    'enter the email on your account and we’ll send a secure recovery link.':'Saisissez l’adresse e-mail de votre compte pour recevoir un lien sécurisé de récupération.',
    'create a new password for your account.':'Créez un nouveau mot de passe pour votre compte.',
    'for security, shericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Pour des raisons de sécurité, Shericeri ne révèle pas l’adresse e-mail du compte dans le navigateur. Vérifiez d’abord votre gestionnaire de mots de passe ou les comptes enregistrés. Si vous ne la retrouvez pas, envoyez une demande de récupération avec les informations de votre commerce.',
    'support can verify the request against your business record. this form does not reveal the stored account email.':'L’assistance peut vérifier votre demande à partir des informations de votre commerce. Ce formulaire ne révèle pas l’adresse e-mail enregistrée.',
    'this profile powers your dashboard, accounting, inventory, forecasts and ai features. country and currency are required.':'Ces informations alimentent votre tableau de bord, la comptabilité, le stock, les prévisions et les fonctions IA. Le pays et la devise sont obligatoires.',
    'tin':'Numéro fiscal','(optional)':'(facultatif)','shericeri id':'Identifiant Shericeri',
    'reachable contact':'Coordonnée joignable','forecast':'Prévisions','name':'Nom',
    'supplier':'Fournisseur','type':'Type','account':'Compte','opening amount':'Montant initial','amount (':'Montant (',
    'food & grocery':'Alimentation et épicerie','cosmetics & beauty':'Cosmétiques et beauté',
    'clothing & shoes':'Vêtements et chaussures','phone accessories':'Accessoires de téléphone','other':'Autre',
    '🟢 online':'🟢 En ligne','＋ add to cart':'＋ Ajouter au panier',
    '🎙 voice entry':'🎙 Saisie vocale','+ add product':'+ Ajouter un produit',
    '📷 take photo':'📷 Prendre une photo','🖼 upload photo':'🖼 Importer une photo',
    '📊 scan barcode':'📊 Scanner le code-barres','🎨 generate image':'🎨 Générer une image',
    '🎙 voice':'🎙 Voix','⇩ import / export':'⇩ Importation / Exportation',
    'optional — track individual customers when it’s useful. most sales can stay anonymous.':'Facultatif : suivez chaque client lorsque cela est utile. La plupart des ventes peuvent rester anonymes.',
    "optional — track individual customers when it's useful. most sales can stay anonymous.":'Facultatif : suivez chaque client lorsque cela est utile. La plupart des ventes peuvent rester anonymes.',
    "hello! i'm your business advisor. ask me:":'Bonjour ! Je suis votre conseiller commercial. Demandez-moi :',
    '🔧 shericeri voice diagnostic':'🔧 Diagnostic vocal Shericeri',
    'this temporary test isolates browser audio transport to the advisor function. it does not call groq, ai, tts, or change your business data.':'Ce test temporaire vérifie uniquement le transfert audio du navigateur vers le conseiller. Il n’appelle ni Groq, ni IA, ni TTS et ne modifie pas vos données commerciales.',
    '🎙️ microphone input':'🎙️ Entrée microphone','🔊 test speaker':'🔊 Tester le haut-parleur',
    '🎙 record test':'🎙 Enregistrer un test','⏹ stop':'⏹ Arrêter',
    '▶ play recording':'▶ Écouter l’enregistrement','📝 whisper only':'📝 Tester Whisper uniquement',
    '🧪 test audio transport':'🧪 Tester le transfert audio','🔍 web search: off':'🔍 Recherche Web : désactivée',
    '🔧 voice diagnostic':'🔧 Diagnostic vocal','ask shericeri what needs attention in your business.':'Demandez à Shericeri ce qui mérite votre attention dans votre commerce.',
    '↻ rebuild accounting':'↻ Reconstruire la comptabilité','✓ check ledger integrity':'✓ Vérifier l’intégrité du grand livre',
    '⇩ download':'⇩ Télécharger','🎙️ talk':'🎙️ Parler',
    'voice is language-locked: shericeri speaks one selected language at a time. english and french use android/browser tts; kinyarwanda requires the local sherpa-onnx tts bridge for spoken output on devices without a kinyarwanda voice.':'La langue parlée par Shericeri est sélectionnée séparément. L’anglais et le français utilisent la synthèse vocale du téléphone ou du navigateur. Pour parler en kinyarwanda, les appareils sans voix kinyarwanda nécessitent le moteur vocal local Sherpa-ONNX.',
    'v13.0 offline-first: merchant data + memory + customers + forecasting foundation; english/french continue online/offline where device engines are available; kinyarwanda offline voice uses the installed platform voice bridge (android, iphone/ipad, windows, or another supported native host) and local merchant data.':'V13.0 fonctionne aussi hors ligne : données commerciales, clients et prévisions restent disponibles localement. L’anglais et le français utilisent les voix disponibles sur l’appareil. La voix kinyarwanda hors ligne nécessite le moteur vocal Sherpa-ONNX installé.',
    'sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let’s talk.':'Shericeri vous accompagne dans la gestion, la comptabilité et l’analyse de votre commerce. Appuyez sur le micro pour parler.'
  });
  Object.assign(dictionaries.rw,{
    '⚡ one business profile across the whole app':'⚡ Amakuru amwe y’ubucuruzi muri porogaramu yose',
    'merchant':'Umucuruzi','good morning,':'Mwaramutse,','⇩ data':'⇩ Amakuru',', or':', cyangwa',
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":'Shericeri iragufasha mu micungire y’amafaranga, ibaruramari n’ubucuruzi. Kanda mikoro tuganire.'
  });
  Object.assign(dictionaries.fr,{
    '⚡ one business profile across the whole app':'⚡ Un seul profil commercial dans toute l’application',
    'merchant':'Commerçant','good morning,':'Bonjour,','⇩ data':'⇩ Données',', or':', ou',
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":'Shericeri vous accompagne dans la gestion, la comptabilité et l’analyse de votre commerce. Appuyez sur le micro pour parler.'
  });
  Object.assign(dictionaries.rw,{
    'search sales by product, customer, amount or date':'Shakisha igurisha ukoresheje igicuruzwa, umukiriya, amafaranga cyangwa itariki',
    'search products by name, category or barcode':'Shakisha ibicuruzwa ukoresheje izina, icyiciro cyangwa kode',
    'search expenses by description, category or date':'Shakisha amafaranga yakoreshejwe ukoresheje ibisobanuro, icyiciro cyangwa itariki',
    'search invoices by number, customer or date':'Shakisha inyemezabuguzi ukoresheje nimero, umukiriya cyangwa itariki',
    'search bills by number, supplier or date':'Shakisha fagitire ukoresheje nimero, umugemura cyangwa itariki',
    'search payments by reference, type or date':'Shakisha ubwishyu ukoresheje nimero, ubwoko cyangwa itariki',
    'thinking…':'Ndimo gutekereza…','searching the web…':'Ndimo gushakisha kuri internet…',
    'ai intelligence':'Isesengura rya AI','local intelligence':'Isesengura rishingiye ku makuru ari muri telefoni',
    'cloud ai was unavailable, so the app used its offline analysis.':'AI yo kuri internet ntiyabonetse, porogaramu ikoresheje isesengura ryo kuri telefoni.',
    'sale captured. saving securely…':'Igurisha ryafashwe. Turibika neza…',
    'sale saved. syncing to your account…':'Igurisha ribitswe. Turimo kurihuza na konti yawe…',
    'sale is visible on this device, but saving or sync needs attention. check pending sync.':'Igurisha riragaragara kuri iki gikoresho, ariko kubika cyangwa kohereza amakuru biracyasaba kugenzurwa. Reba ibitegereje koherezwa.'
  });
  Object.assign(dictionaries.fr,{
    'search sales by product, customer, amount or date':'Rechercher les ventes par produit, client, montant ou date',
    'search products by name, category or barcode':'Rechercher les produits par nom, catégorie ou code-barres',
    'search expenses by description, category or date':'Rechercher les dépenses par description, catégorie ou date',
    'search invoices by number, customer or date':'Rechercher les factures par numéro, client ou date',
    'search bills by number, supplier or date':'Rechercher les notes par numéro, fournisseur ou date',
    'search payments by reference, type or date':'Rechercher les paiements par référence, type ou date',
    'thinking…':'Réflexion en cours…','searching the web…':'Recherche sur le Web…',
    'ai intelligence':'Analyse par IA','local intelligence':'Analyse locale',
    'cloud ai was unavailable, so the app used its offline analysis.':'L’IA en ligne était indisponible ; l’application a utilisé son analyse locale.',
    'sale captured. saving securely…':'Vente enregistrée. Enregistrement sécurisé…',
    'sale saved. syncing to your account…':'Vente enregistrée. Synchronisation avec votre compte…',
    'sale is visible on this device, but saving or sync needs attention. check pending sync.':'La vente est visible sur cet appareil, mais son enregistrement ou sa synchronisation nécessite une vérification. Consultez les éléments en attente.'
  });
  Object.assign(dictionaries.rw,{
    'void':'Yahagaritswe','voided':'Yahagaritswe','void sale':'Hagarika igurisha','void reason':'Impamvu yo guhagarika igurisha',
    'voided sale':'Igurisha ryahagaritswe','voided at':'Igihe ryahagaritswe','voided by':'Uwaryahagaritse',
    'pending sync':'Ibitegereje koherezwa','pending activities':'Ibikorwa bitaroherezwa','need attention':'Bikeneye kwitabwaho',
    'needs attention':'Bikeneye kwitabwaho','waiting for retry':'Bitegereje kongera kugeragezwa','waiting to sync':'Bitegereje koherezwa',
    'everything is synchronized.':'Amakuru yose yaroherejwe kandi arahura.','loading pending activities…':'Turimo kureba ibikorwa bitaroherezwa…',
    'review and retry blocked items':'Suzuma wongere ugerageze kohereza ibyahagaze','close':'Funga','attempts':'Inshuro zo kugerageza','next retry':'Igihe cyo kongera kugerageza',
    'sale voided':'Igurisha ryahagaritswe','sale history':'Amateka y’igurisha','sales history':'Amateka y’ibyagurishijwe',
    'favorites':'Ibyatoranyijwe','favorite':'Icyatoranyijwe','add product':'Ongeraho igicuruzwa','add products':'Ongeraho ibicuruzwa',
    'ai priorities':'Ibyihutirwa AI igaragaza','priority':'Icyihutirwa','priority actions':'Ibikorwa byihutirwa',
    'reports':'Raporo','financial reports':'Raporo z’imari','management reports':'Raporo z’ubuyobozi',
    'revenue':'Amafaranga yinjiye','receivable':'Amafaranga umukiriya akurimo','receivables':'Amafaranga abakiriya bakurimo',
    'accounts receivable':'Amafaranga abakiriya bakurimo','profit':'Inyungu','gross profit':'Inyungu mbere yo gukuramo andi mafaranga',
    'net profit':'Inyungu isigara nyuma yo gukuramo ibyakoreshejwe',
    'enter the reason for voiding this sale (required):':'Andika impamvu yo guhagarika iri gurisha (birakenewe):',
    'a clear void reason is required.':'Ugomba kwandika neza impamvu yo guhagarika igurisha.',
    'only an owner, admin or authorized manager can void sales.':'Guhagarika igurisha byemewe kuri nyir’ubucuruzi, ushinzwe ubuyobozi cyangwa umuyobozi wabiherewe uburenganzira gusa.',
    'inventory':'Ububiko','inventory movements':'Imigendekere y’ibicuruzwa mu bubiko',
    'devices':'Ibikoresho','devices added':'Ibikoresho byongeweho','registered devices':'Ibikoresho byanditswe',
    'device name':'Izina ry’igikoresho','last seen':'Giheruka gukoreshwa','revoke device':'Kuraho uburenganzira bw’igikoresho',
    'audit trail':'Amateka y’ibikorwa','audit log':'Amateka y’impinduka','actor':'Uwakoze igikorwa','action':'Igikorwa','entity':'Ikintu cyahinduwe','details':'Ibisobanuro',
    'search':'Shakisha','search inventory by product or movement':'Shakisha ibicuruzwa cyangwa uko byinjiye n’uko byasohotse',
    'search audit trail by user, action or date':'Shakisha amateka ukoresheje umukozi, igikorwa cyangwa itariki',
    'search reports by name or period':'Shakisha raporo ukoresheje izina cyangwa igihe','type to search':'Andika hano kugira ngo ushakishe',
    'enter a reason':'Andika impamvu','save changes':'Bika impinduka','cancel':'Reka','confirm':'Emeza','delete':'Siba','edit':'Hindura',
    'receivables aging':'Igihe imyenda imaze itarishyurwa','payables':'Amafaranga ugomba kwishyura',
    'cash flow':'Uko amafaranga yinjira n’asohoka','balance sheet':'Imbonerahamwe y’umutungo n’imyenda',
    'income statement':'Raporo y’inyungu n’igihombo','trial balance':'Urutonde rw’uko konti zingana',
    'gross margin':'Inyungu rusange ku byagurishijwe','inventory value':'Agaciro k’ibiri mu bubiko',
    'stock movement':'Imigendekere y’ibicuruzwa','low stock':'Ibicuruzwa biri hafi gushira'
  });
  Object.assign(dictionaries.fr,{
    'void':'Annulée','voided':'Annulée','void sale':'Annuler la vente','void reason':'Motif d’annulation',
    'voided sale':'Vente annulée','voided at':'Date d’annulation','voided by':'Annulée par',
    'pending sync':'Synchronisation en attente','pending activities':'Opérations en attente','need attention':'À traiter','needs attention':'À traiter',
    'waiting for retry':'Nouvelle tentative prévue','waiting to sync':'En attente de synchronisation',
    'everything is synchronized.':'Toutes les données sont synchronisées.','loading pending activities…':'Chargement des opérations en attente…',
    'review and retry blocked items':'Examiner et réessayer les opérations bloquées','close':'Fermer','attempts':'Tentatives','next retry':'Prochaine tentative',
    'sale voided':'Vente annulée','sale history':'Historique des ventes','sales history':'Historique des ventes',
    'favorites':'Favoris','favorite':'Favori','add product':'Ajouter un produit','add products':'Ajouter des produits',
    'ai priorities':'Priorités de l’IA','priority':'Priorité','priority actions':'Actions prioritaires',
    'reports':'Rapports','financial reports':'Rapports financiers','management reports':'Rapports de gestion',
    'revenue':'Chiffre d’affaires','receivable':'Créance client','receivables':'Créances clients','accounts receivable':'Créances clients',
    'profit':'Bénéfice','gross profit':'Marge brute','net profit':'Bénéfice net',
    'enter the reason for voiding this sale (required):':'Indiquez le motif d’annulation de cette vente (obligatoire) :',
    'a clear void reason is required.':'Un motif d’annulation précis est obligatoire.',
    'only an owner, admin or authorized manager can void sales.':'Seul le propriétaire, un administrateur ou un gestionnaire autorisé peut annuler des ventes.',
    'inventory':'Stock','inventory movements':'Mouvements de stock','devices':'Appareils','devices added':'Appareils ajoutés',
    'registered devices':'Appareils enregistrés','device name':'Nom de l’appareil','last seen':'Dernière activité','revoke device':'Révoquer l’appareil',
    'audit trail':'Piste d’audit','audit log':'Journal d’audit','actor':'Auteur','action':'Action','entity':'Élément concerné','details':'Détails',
    'search':'Rechercher','search inventory by product or movement':'Rechercher le stock par produit ou mouvement',
    'search audit trail by user, action or date':'Rechercher dans la piste d’audit par utilisateur, action ou date',
    'search reports by name or period':'Rechercher les rapports par nom ou période','type to search':'Saisissez pour rechercher',
    'enter a reason':'Saisissez un motif','save changes':'Enregistrer les modifications','cancel':'Annuler','confirm':'Confirmer','delete':'Supprimer','edit':'Modifier',
    'receivables aging':'Ancienneté des créances','payables':'Dettes fournisseurs','cash flow':'Flux de trésorerie',
    'balance sheet':'Bilan','income statement':'Compte de résultat','trial balance':'Balance générale',
    'gross margin':'Marge brute','inventory value':'Valeur du stock','stock movement':'Mouvements de stock','low stock':'Stock faible'
  });
  Object.assign(dictionaries.rw,{
    'statement of financial position':'Imbonerahamwe y’imiterere y’umutungo n’imyenda','current assets':'Umutungo ukoreshwa mu gihe gito',
    'cash and cash equivalents':'Amafaranga mu ntoki, kuri banki na Mobile Money','trade receivables':'Amafaranga abakiriya batarishyura',
    'inventory':'Ibicuruzwa biri mu bubiko','tax recoverable':'Umusoro ugomba kugaruzwa','other current assets':'Undi mutungo w’igihe gito',
    'total current assets':'Igiteranyo cy’umutungo w’igihe gito','other / non-current assets':'Undi mutungo w’igihe kirekire',
    'total assets':'Igiteranyo cy’umutungo','current liabilities':'Imyenda igomba kwishyurwa mu gihe gito',
    'trade and other payables':'Amafaranga ugomba kwishyura abatanga ibicuruzwa na serivisi','tax payable':'Umusoro ugomba kwishyurwa',
    'other / non-current liabilities':'Indi myenda y’igihe kirekire','total liabilities':'Igiteranyo cy’imyenda',
    'equity':'Igishoro n’umutungo bwite','owner equity':'Igishoro cya nyir’ubucuruzi',
    'owner drawings':'Amafaranga nyir’ubucuruzi yikuye mu bucuruzi','retained earnings / current period profit':'Inyungu zasigaye n’iy’iki gihe',
    'total equity':'Igiteranyo cy’igishoro n’inyungu zasigaye','total liabilities and equity':'Igiteranyo cy’imyenda n’igishoro',
    'as at':'Ku itariki ya','statement of profit or loss':'Imbonerahamwe y’inyungu cyangwa igihombo','for the period ended':'Mu gihe cyarangiye ku',
    'sales revenue':'Amafaranga yavuye mu igurisha','sales returns & discounts':'Ibyagaruwe n’ibiciro byagabanyijwe',
    'other income':'Andi mafaranga yinjiye','total revenue':'Igiteranyo cy’amafaranga yinjiye','cost of sales':'Ikiguzi cy’ibicuruzwa byagurishijwe',
    'gross profit':'Inyungu mbumbe','operating expenses':'Amafaranga yakoreshejwe mu bikorwa','income tax expense':'Umusoro ku nyungu',
    'total cost of sales':'Igiteranyo cy’ikiguzi cy’ibicuruzwa byagurishijwe','total operating expenses':'Igiteranyo cy’amafaranga yakoreshejwe mu bikorwa','total income tax expense':'Igiteranyo cy’umusoro ku nyungu','total other / non-current assets':'Igiteranyo cy’undi mutungo w’igihe kirekire','total current liabilities':'Igiteranyo cy’imyenda y’igihe gito','total other / non-current liabilities':'Igiteranyo cy’indi myenda y’igihe kirekire','for the period ended':'Mu gihe cyarangiye ku','as at':'Ku itariki ya','total revenue':'Igiteranyo cy’amafaranga yinjiye','total current assets':'Igiteranyo cy’umutungo w’igihe gito','total equity':'Igiteranyo cy’igishoro n’inyungu zasigaye','total liabilities and equity':'Igiteranyo cy’imyenda n’igishoro',
    'profit before tax':'Inyungu mbere y’umusoro','profit for the period':'Inyungu y’igihe cyatoranyijwe',
    'statement of financial position':'Imbonerahamwe y’imiterere y’umutungo n’imyenda','statement of profit or loss':'Imbonerahamwe y’inyungu cyangwa igihombo','IFRS-style presentation using posted ledger balances. Full IFRS compliance also requires complete records and appropriate policies for accruals, depreciation, impairment, provisions, tax and current/non-current classification.':'Iyi raporo iteguye mu buryo busa n’ubwa IFRS ikoresheje amakuru yanditswe mu ibaruramari. Kugira ngo yubahirize IFRS yose, hakenewe amakuru yuzuye n’amabwiriza akwiye ku mafaranga agomba kwishyurwa, igabanuka ry’agaciro k’umutungo, igihombo gishoboka, imisoro no gutandukanya iby’igihe gito n’igihe kirekire.',
    'cash on hand':'Amafaranga mu ntoki','bank accounts':'Amafaranga kuri banki','mobile money':'Amafaranga kuri Mobile Money',
    'accounts receivable':'Amafaranga abakiriya bakurimo','accounts payable':'Amafaranga ugomba kwishyura','input tax receivable':'Umusoro wishyuwe utegereje kugaruzwa',
    'other liabilities':'Indi myenda','sales revenue':'Amafaranga yavuye mu igurisha','cost of goods sold':'Ikiguzi cy’ibicuruzwa byagurishijwe',
    'operating expenses':'Amafaranga yakoreshejwe mu bikorwa','tax expense':'Umusoro ku nyungu'
  });
  Object.assign(dictionaries.fr,{
    'statement of financial position':'État de la situation financière','current assets':'Actifs courants',
    'cash and cash equivalents':'Trésorerie et équivalents de trésorerie','trade receivables':'Créances clients',
    'inventory':'Stocks','tax recoverable':'Taxes à récupérer','other current assets':'Autres actifs courants',
    'total current assets':'Total des actifs courants','other / non-current assets':'Autres actifs / actifs non courants',
    'total assets':'Total des actifs','current liabilities':'Passifs courants','trade and other payables':'Dettes fournisseurs et autres créditeurs',
    'tax payable':'Impôts et taxes à payer','other / non-current liabilities':'Autres passifs / passifs non courants',
    'total liabilities':'Total des passifs','equity':'Capitaux propres','owner equity':'Capital du propriétaire',
    'owner drawings':'Prélèvements du propriétaire','retained earnings / current period profit':'Résultats accumulés / bénéfice de la période',
    'total equity':'Total des capitaux propres','total liabilities and equity':'Total des passifs et des capitaux propres',
    'as at':'Au','statement of profit or loss':'État du résultat net','for the period ended':'Pour la période close le',
    'sales revenue':'Chiffre d’affaires','sales returns & discounts':'Retours sur ventes et rabais','other income':'Autres produits',
    'total revenue':'Total des produits','cost of sales':'Coût des ventes','gross profit':'Marge brute',
    'total cost of sales':'Total du coût des ventes','total operating expenses':'Total des charges opérationnelles','total income tax expense':'Total de la charge d’impôt sur le résultat','total other / non-current assets':'Total des autres actifs / actifs non courants','total current liabilities':'Total des passifs courants','total other / non-current liabilities':'Total des autres passifs / passifs non courants','for the period ended':'Pour la période close le','as at':'Au','total current assets':'Total des actifs courants','total equity':'Total des capitaux propres','total liabilities and equity':'Total des passifs et des capitaux propres',
    'operating expenses':'Charges opérationnelles','income tax expense':'Charge d’impôt sur le résultat',
    'profit before tax':'Résultat avant impôt','profit for the period':'Résultat de la période',
    'statement of financial position':'État de la situation financière','statement of profit or loss':'État du résultat net','IFRS-style presentation using posted ledger balances. Full IFRS compliance also requires complete records and appropriate policies for accruals, depreciation, impairment, provisions, tax and current/non-current classification.':'Présentation de type IFRS fondée sur les soldes comptabilisés. La conformité complète aux IFRS exige également des pièces exhaustives et des méthodes adaptées pour les charges à payer, amortissements, dépréciations, provisions, impôts et classement courant/non courant.',
    'cash on hand':'Espèces en caisse','bank accounts':'Comptes bancaires','mobile money':'Mobile Money',
    'accounts receivable':'Créances clients','accounts payable':'Dettes fournisseurs','input tax receivable':'TVA déductible à récupérer',
    'other liabilities':'Autres passifs','cost of goods sold':'Coût des marchandises vendues','tax expense':'Charge fiscale'
  });
  const pendingFragments={
    rw:[
      ['pending activities','ibikorwa bitaroherezwa'],['need attention','bikeneye kwitabwaho'],
      ['Waiting for retry','Bitegereje kongera kugeragezwa'],['Waiting to sync','Bitegereje koherezwa'],
      ['The server rejected this activity. Review permissions or the reported data error.','Seriveri yanze iki gikorwa. Reba uburenganzira cyangwa amakuru y’ikosa yatanzwe.'],
      ['A previous sync attempt failed; automatic retry is scheduled.','Kohereza byageragejwe biranga; sisitemu izongera kugerageza ubwayo.'],
      ['Saved on this device and waiting for the next sync attempt.','Byabitswe kuri iki gikoresho, bitegereje kongera koherezwa.'],
      ['Could not read pending activities.','Ntibyashobotse gusoma ibikorwa bitaroherezwa.'],
      ['Retry ','Ongera ugerageze kohereza '],[' blocked activities? This resubmits them without changing their business details.',' byahagaze? Bizongera koherezwa hadahinduwe amakuru y’ubucuruzi.']
    ],
    fr:[
      ['pending activities','opérations en attente'],['need attention','à traiter'],
      ['Waiting for retry','Nouvel essai prévu'],['Waiting to sync','En attente de synchronisation'],
      ['The server rejected this activity. Review permissions or the reported data error.','Le serveur a rejeté cette opération. Vérifiez les autorisations ou l’erreur signalée.'],
      ['A previous sync attempt failed; automatic retry is scheduled.','Une tentative précédente a échoué ; une nouvelle tentative automatique est prévue.'],
      ['Saved on this device and waiting for the next sync attempt.','Enregistré sur cet appareil, en attente de la prochaine synchronisation.'],
      ['Could not read pending activities.','Impossible de lire les opérations en attente.'],
      ['Retry ','Réessayer '],[' blocked activities? This resubmits them without changing their business details.',' opérations bloquées ? Elles seront renvoyées sans modifier leurs données commerciales.']
    ]
  };
  phraseFragments.rw.push(...pendingFragments.rw);
  phraseFragments.fr.push(...pendingFragments.fr);
  Object.assign(dictionaries.rw,{
    'sale':'Igurisha','expense':'Amafaranga yakoreshejwe','purchase':'Ibyaguzwe','product':'Igicuruzwa',
    'inventory adjustment':'Ihinduka ry’umubare w’ibicuruzwa','sale invoice recorded':'Inyemezabuguzi y’igurisha yanditswe',
    'sale recorded':'Igurisha ryanditswe','product saved':'Igicuruzwa cyabitswe','product deleted':'Igicuruzwa cyasibwe',
    'expense recorded':'Amafaranga yakoreshejwe yanditswe','expense deleted':'Amafaranga yakoreshejwe yasibwe',
    'accounting entry':'Ibyanditswe mu ibaruramari','accounting record':'Inyandiko y’ibaruramari',
    'shericeri memory':'Ububiko bw’ibyo Shericeri yibuka','business profile':'Amakuru y’ubucuruzi',
    'purchase recorded':'Ibyaguzwe byanditswe','cash movement':'Igikorwa cy’amafaranga',
    'budget updated':'Bije yavuguruwe','business update':'Amakuru y’ubucuruzi',
    'needs attention':'Bikeneye kwitabwaho','revoked':'Byakuweho','signed out / expired':'Yasohotse / igihe cyarangiye',
    'current session':'Iyi sesiyo','active':'Birakora','revoke session':'Hagarika iyi sesiyo',
    'staff member':'Umukozi','platform':'Igikoresho gikoresha sisitemu','record':'Inyandiko',
    'recent audit trail':'Amateka aheruka y’ibikorwa','recent audit log':'Amateka aheruka y’impinduka',
    'no audited changes have been recorded yet.':'Nta mpinduka zirandikwa mu mateka y’igenzura.',
    'no staff device sessions have been registered yet.':'Nta gikoresho cy’umukozi kirandikwa kugeza ubu.',
    'unknown device':'Igikoresho kitazwi','time unavailable':'Igihe kitazwi',
    'status / reason':'Imiterere / impamvu','voided sale':'Igurisha ryahagaritswe',
    'no reason recorded':'Nta mpamvu yanditswe','sale (voided)':'Igurisha ryahagaritswe',
    'cash movement':'Igikorwa cy’amafaranga','supplier':'Ugemura ibicuruzwa',
    'accounts payable':'Amafaranga tugomba kwishyura abagemura',
    'receivable balance':'Amafaranga umukiriya akirimo','outstanding balance':'Amafaranga atarishyurwa',
    'payment received':'Ubwishyu bwakiriwe','payment made':'Ubwishyu bwakozwe',
    'refund':'Gusubiza amafaranga','refunds':'Amafaranga yasubijwe',
    'credit note':'Inyandiko igabanya umwenda','debit note':'Inyandiko yongera umwenda',
    'tax payable':'Umusoro ugomba kwishyurwa','tax receivable':'Umusoro ugomba kwishyurwa n’abandi',
    'cash balance':'Amafaranga asigaye mu ntoki','bank balance':'Amafaranga asigaye muri banki',
    'account balance':'Amafaranga asigaye kuri konti','reconciliation':'Guhuza ibitabo n’inyandiko za banki',
    'journal':'Igitabo cy’ibaruramari','journal entry':'Icyanditswe mu gitabo cy’ibaruramari',
    'debit':'Debit (umubare wandikwa ibumoso)','credit':'Credit (umubare wandikwa iburyo)',
    'opening balance':'Amafaranga yatangiranye na konti','closing balance':'Amafaranga asigaye konti ifunze',
    'financial position':'Imiterere y’umutungo n’imyenda','gross margin':'Inyungu rusange ku byagurishijwe',
    'net margin':'Inyungu isigara nyuma y’ibyakoreshejwe','operating expenses':'Amafaranga akoreshwa mu mikorere y’ubucuruzi',
    'cost of goods sold':'Ikiguzi cy’ibicuruzwa byagurishijwe','accounts receivable aging':'Igihe imyenda y’abakiriya imaze',
    'inventory turnover':'Inshuro ibicuruzwa bisimburana mu bubiko','stock valuation':'Agaciro k’ibicuruzwa biri mu bubiko',
    'voided sale history':'Amateka y’igurisha ryahagaritswe','status / reason':'Imiterere / impamvu'
  });
  Object.assign(dictionaries.fr,{
    'sale':'Vente','expense':'Dépense','purchase':'Achat','product':'Produit',
    'inventory adjustment':'Ajustement de stock','sale invoice recorded':'Facture de vente enregistrée',
    'sale recorded':'Vente enregistrée','product saved':'Produit enregistré','product deleted':'Produit supprimé',
    'expense recorded':'Dépense enregistrée','expense deleted':'Dépense supprimée',
    'accounting entry':'Écriture comptable','accounting record':'Enregistrement comptable',
    'shericeri memory':'Mémoire Shericeri','business profile':'Profil commercial',
    'purchase recorded':'Achat enregistré','cash movement':'Mouvement de trésorerie',
    'budget updated':'Budget mis à jour','business update':'Mise à jour commerciale',
    'needs attention':'À traiter','revoked':'Révoqué','signed out / expired':'Déconnecté / expiré',
    'current session':'Session actuelle','active':'Actif','revoke session':'Révoquer la session',
    'staff member':'Membre du personnel','platform':'Plateforme','record':'Enregistrement',
    'recent audit trail':'Piste d’audit récente','recent audit log':'Journal d’audit récent',
    'no audited changes have been recorded yet.':'Aucune modification auditée n’a encore été enregistrée.',
    'no staff device sessions have been registered yet.':'Aucune session d’appareil du personnel n’a encore été enregistrée.',
    'unknown device':'Appareil inconnu','time unavailable':'Heure indisponible',
    'status / reason':'Statut / motif','voided sale':'Vente annulée','no reason recorded':'Aucun motif enregistré',
    'sale (voided)':'Vente annulée','supplier':'Fournisseur',
    'accounts payable':'Dettes fournisseurs','receivable balance':'Solde des créances clients',
    'outstanding balance':'Solde impayé','payment received':'Paiement reçu','payment made':'Paiement effectué',
    'refund':'Remboursement','refunds':'Remboursements','credit note':'Avoir','debit note':'Note de débit',
    'tax payable':'Taxe à payer','tax receivable':'Taxe à récupérer','cash balance':'Solde de caisse',
    'bank balance':'Solde bancaire','account balance':'Solde du compte',
    'reconciliation':'Rapprochement bancaire','journal':'Journal comptable','journal entry':'Écriture comptable',
    'debit':'Débit','credit':'Crédit','opening balance':'Solde initial','closing balance':'Solde de clôture',
    'financial position':'Situation financière','gross margin':'Marge brute','net margin':'Marge nette',
    'operating expenses':'Charges d’exploitation','cost of goods sold':'Coût des marchandises vendues',
    'accounts receivable aging':'Ancienneté des créances clients','inventory turnover':'Rotation des stocks',
    'stock valuation':'Valorisation du stock','voided sale history':'Historique des ventes annulées'
  });
  Object.assign(dictionaries.rw,{
    'search expenses by description, category, amount or date':'Shakisha amafaranga yakoreshejwe ukoresheje ibisobanuro, icyiciro, amafaranga cyangwa itariki',
    'search invoices by number or customer':'Shakisha inyemezabuguzi ukoresheje nimero cyangwa umukiriya',
    'search bills by number or supplier':'Shakisha fagitire ukoresheje nimero cyangwa umugemura',
    'search payments by date, type or reference':'Shakisha ubwishyu ukoresheje itariki, ubwoko cyangwa nimero iburanga',
    'search inventory by product or movement':'Shakisha ububiko ukoresheje igicuruzwa cyangwa imigendekere yacyo',
    'search audit trail by user, action or date':'Shakisha amateka ukoresheje umukozi, igikorwa cyangwa itariki',
    'search reports by name or period':'Shakisha raporo ukoresheje izina cyangwa igihe',
    'reason for editing this product (required):':'Impamvu yo guhindura iki gicuruzwa (birakenewe):',
    'reason for deleting this product (required):':'Impamvu yo gusiba iki gicuruzwa (birakenewe):',
    'reason for deleting this expense (required):':'Impamvu yo gusiba aya mafaranga yakoreshejwe (birakenewe):',
    'reason for removing this customer (required):':'Impamvu yo gukuraho uyu mukiriya (birakenewe):',
    'reason for removing this supplier (required):':'Impamvu yo gukuraho uyu mugemura (birakenewe):',
    'reason for deleting this ordered purchase (required):':'Impamvu yo gusiba ibyo wari watumije (birakenewe):',
    'reason for deleting this cash movement (required):':'Impamvu yo gusiba iki gikorwa cy’amafaranga (birakenewe):',
    'reason for deleting this budget (required):':'Impamvu yo gusiba iyi bije (birakenewe):',
    'staff member name:':'Amazina y’umukozi:',
    'email address (leave blank to remove email login):':'Imeyili (siga ubusa niba ushaka kuyikuraho):',
    'phone number in international format (leave blank to remove phone login):':'Nimero ya telefoni mu buryo mpuzamahanga (siga ubusa niba ushaka kuyikuraho):',
    'username (optional; leave blank to remove):':'Izina ryo gukoresha (si ngombwa; siga ubusa kugira ngo urikureho):',
    'role: cashier, inventory, accountant, manager, admin or custom':'Inshingano: uwakira amafaranga, ububiko, umucungamutungo, umuyobozi, admin cyangwa izindi',
    'responsibilities:':'Imirimo ashinzwe:',
    'country and currency are required.':'Ugomba guhitamo igihugu n’ifaranga.',
    'please choose a jpg, png, webp or gif image.':'Hitamo ifoto ya JPG, PNG, WebP cyangwa GIF.',
    'please choose an image under 4mb.':'Hitamo ifoto itarengeje 4 MB.',
    'type a product name first so the ai knows what to generate.':'Banza wandike izina ry’igicuruzwa kugira ngo AI imenyerwe icyo ikora.',
    'enter a product name, a positive selling price, and valid non-negative cost and stock values.':'Andika izina ry’igicuruzwa, igiciro cyo kugurisha kirenze zeru, ikiguzi n’umubare uri mu bubiko bitari munsi ya zeru.',
    'excel export library did not load. check your connection and try again.':'Porogaramu yo kohereza Excel ntiyafungutse. Reba internet wongere ugerageze.',
    'pdf export library did not load. check your connection and try again.':'Porogaramu yo kohereza PDF ntiyafungutse. Reba internet wongere ugerageze.',
    'enter an expense description and a positive amount.':'Andika ibisobanuro by’amafaranga yakoreshejwe n’umubare urenze zeru.',
    'enter a customer name.':'Andika izina ry’umukiriya.',
    'revoke this device session? it will lose access on its next server request.':'Urashaka guhagarika iki gikoresho? Kizatakaza uburenganzira kikongera kugerageza guhuza na seriveri.',
    'add sample products so you can test the app? this will not remove existing data.':'Ongeraho ibicuruzwa by’igerageza kugira ngo ugerageze porogaramu? Ibi ntibisiba amakuru asanzwe ahari.',
    'data imported.':'Amakuru yinjijwe neza.',
    'that file does not look like a valid ai business os backup, or the database migration is not installed yet.':'Iyi dosiye ntigaragara nka kopi yemewe ya AI Business OS, cyangwa ivugurura rya database ntirashyirwaho.',
    'type a question first, then tap 🔍 to search the web for it.':'Banza wandike ikibazo, hanyuma ukande 🔍 kugira ngo ushakishe kuri internet.',
    'enter a supplier name.':'Andika izina ry’ugemura ibicuruzwa.',
    'choose a product and enter a whole-number quantity and a valid unit cost (decimals allowed).':'Hitamo igicuruzwa, wandike ingano y’ibice byuzuye n’ikiguzi cya kimwe, harimo n’imibare y’uduce.',
    'received purchases cannot be deleted because they affect inventory and accounting. record a purchase return/adjustment instead.':'Ibyaguzwe byamaze kwakirwa ntibishobora gusibwa kuko bihindura ububiko n’ibaruramari. Andika ko wabigaruje cyangwa ukosore umubare.',
    'enter an amount and description.':'Andika amafaranga n’ibisobanuro byayo.',
    'complete the budget details.':'Uzuza amakuru yose ya bije.',
    'complete the invoice line with a positive price.':'Uzuza umurongo w’inyemezabuguzi ushyiramo igiciro kirenze zeru.',
    'due date cannot be before the invoice date.':'Itariki ntarengwa yo kwishyura ntishobora kuba mbere y’itariki y’inyemezabuguzi.',
    'this invoice date is inside a locked accounting period.':'Iyi tariki y’inyemezabuguzi iri mu gihe cy’ibaruramari cyafunzwe.',
    'invoice created.':'Inyemezabuguzi yakozwe neza.',
    'complete the bill line with a positive cost.':'Uzuza umurongo wa fagitire ushyiramo ikiguzi kirenze zeru.',
    'due date cannot be before the bill date.':'Itariki ntarengwa yo kwishyura ntishobora kuba mbere y’itariki ya fagitire.',
    'this bill date is inside a locked accounting period.':'Iyi tariki ya fagitire iri mu gihe cy’ibaruramari cyafunzwe.',
    'bill created.':'Fagitire yakozwe neza.',
    'enter an amount and choose a cash/bank account.':'Andika amafaranga hanyuma uhitemo konti y’amafaranga cyangwa banki.',
    'this payment date is inside a locked accounting period.':'Iyi tariki y’ubwishyu iri mu gihe cy’ibaruramari cyafunzwe.',
    'payment recorded.':'Ubwishyu bwanditswe neza.',
    'enter an account name.':'Andika izina rya konti.',
    'use yyyy-mm-dd.':'Koresha uburyo YYYY-MM-DD.',
    'enter a tax name and rate.':'Andika izina ry’umusoro n’igipimo cyawo.',
    'enter recurring transaction details.':'Andika amakuru y’igikorwa gisubiramo.',
    'enter an opening balance.':'Andika amafaranga yatangiranye na konti.',
    'accounting rebuild completed for records that did not already have ledger entries.':'Ibaruramari ryubatswe bushya ku nyandiko zitari zifite ibyanditswe mu bitabo.',
    'the write-off quantity cannot exceed the current stock.':'Umubare w’ibicuruzwa byangiritse ntushobora kurenza ibiri mu bubiko.',
    'the product must have a positive unit cost before its stock value can be adjusted.':'Igicuruzwa kigomba kuba gifite ikiguzi cya kimwe kirenze zeru kugira ngo agaciro k’ububiko gakorweho ikosora.',
    'pdf engine is not available.':'Porogaramu ikora PDF ntiboneka.',
    'accounting rebuild completed for records that did not already have ledger entries.':'Ibaruramari ryubatswe bushya ku nyandiko zitari zifite ibyanditswe mu bitabo.'
  });
  Object.assign(dictionaries.fr,{
    'search expenses by description, category, amount or date':'Rechercher les dépenses par description, catégorie, montant ou date',
    'search invoices by number or customer':'Rechercher les factures par numéro ou client',
    'search bills by number or supplier':'Rechercher les factures fournisseurs par numéro ou fournisseur',
    'search payments by date, type or reference':'Rechercher les paiements par date, type ou référence',
    'search inventory by product or movement':'Rechercher le stock par produit ou mouvement',
    'search audit trail by user, action or date':'Rechercher dans la piste d’audit par utilisateur, action ou date',
    'search reports by name or period':'Rechercher les rapports par nom ou période',
    'reason for editing this product (required):':'Motif de modification de ce produit (obligatoire) :',
    'reason for deleting this product (required):':'Motif de suppression de ce produit (obligatoire) :',
    'reason for deleting this expense (required):':'Motif de suppression de cette dépense (obligatoire) :',
    'reason for removing this customer (required):':'Motif de suppression de ce client (obligatoire) :',
    'reason for removing this supplier (required):':'Motif de suppression de ce fournisseur (obligatoire) :',
    'reason for deleting this ordered purchase (required):':'Motif de suppression de cet achat commandé (obligatoire) :',
    'reason for deleting this cash movement (required):':'Motif de suppression de ce mouvement de trésorerie (obligatoire) :',
    'reason for deleting this budget (required):':'Motif de suppression de ce budget (obligatoire) :',
    'staff member name:':'Nom du membre du personnel :',
    'email address (leave blank to remove email login):':'Adresse e-mail (laisser vide pour supprimer la connexion par e-mail) :',
    'phone number in international format (leave blank to remove phone login):':'Numéro de téléphone au format international (laisser vide pour supprimer la connexion par téléphone) :',
    'username (optional; leave blank to remove):':'Nom d’utilisateur (facultatif ; laisser vide pour le supprimer) :',
    'role: cashier, inventory, accountant, manager, admin or custom':'Rôle : caissier, stock, comptable, responsable, administrateur ou personnalisé',
    'responsibilities:':'Responsabilités :',
    'country and currency are required.':'Le pays et la devise sont obligatoires.',
    'please choose a jpg, png, webp or gif image.':'Veuillez choisir une image JPG, PNG, WebP ou GIF.',
    'please choose an image under 4mb.':'Veuillez choisir une image de moins de 4 Mo.',
    'type a product name first so the ai knows what to generate.':'Saisissez d’abord le nom du produit pour indiquer à l’IA quoi générer.',
    'enter a product name, a positive selling price, and valid non-negative cost and stock values.':'Saisissez un nom de produit, un prix de vente positif et des coûts et quantités de stock valides et non négatifs.',
    'excel export library did not load. check your connection and try again.':'La bibliothèque d’export Excel n’a pas chargé. Vérifiez votre connexion et réessayez.',
    'pdf export library did not load. check your connection and try again.':'La bibliothèque d’export PDF n’a pas chargé. Vérifiez votre connexion et réessayez.',
    'enter an expense description and a positive amount.':'Saisissez la description de la dépense et un montant positif.',
    'enter a customer name.':'Saisissez le nom du client.',
    'revoke this device session? it will lose access on its next server request.':'Révoquer cette session d’appareil ? Elle perdra son accès lors de sa prochaine requête au serveur.',
    'add sample products so you can test the app? this will not remove existing data.':'Ajouter des produits de démonstration pour tester l’application ? Les données existantes ne seront pas supprimées.',
    'data imported.':'Données importées.',
    'that file does not look like a valid ai business os backup, or the database migration is not installed yet.':'Ce fichier ne semble pas être une sauvegarde valide d’AIBOSX, ou la migration de base de données n’est pas encore installée.',
    'type a question first, then tap 🔍 to search the web for it.':'Saisissez d’abord une question, puis appuyez sur 🔍 pour lancer une recherche sur le Web.',
    'enter a supplier name.':'Saisissez le nom du fournisseur.',
    'choose a product and enter a whole-number quantity and a valid unit cost (decimals allowed).':'Choisissez un produit, saisissez une quantité entière et un coût unitaire valide, décimales comprises.',
    'received purchases cannot be deleted because they affect inventory and accounting. record a purchase return/adjustment instead.':'Les achats réceptionnés ne peuvent pas être supprimés car ils affectent le stock et la comptabilité. Enregistrez plutôt un retour ou un ajustement d’achat.',
    'enter an amount and description.':'Saisissez un montant et une description.',
    'complete the budget details.':'Complétez les informations du budget.',
    'complete the invoice line with a positive price.':'Complétez la ligne de facture avec un prix positif.',
    'due date cannot be before the invoice date.':'La date d’échéance ne peut pas précéder la date de facture.',
    'this invoice date is inside a locked accounting period.':'La date de cette facture se trouve dans une période comptable clôturée.',
    'invoice created.':'Facture créée.',
    'complete the bill line with a positive cost.':'Complétez la ligne de facture fournisseur avec un coût positif.',
    'due date cannot be before the bill date.':'La date d’échéance ne peut pas précéder la date de la facture fournisseur.',
    'this bill date is inside a locked accounting period.':'La date de cette facture fournisseur se trouve dans une période comptable clôturée.',
    'bill created.':'Facture fournisseur créée.',
    'enter an amount and choose a cash/bank account.':'Saisissez un montant et choisissez un compte de caisse ou bancaire.',
    'this payment date is inside a locked accounting period.':'La date de ce paiement se trouve dans une période comptable clôturée.',
    'payment recorded.':'Paiement enregistré.',
    'enter an account name.':'Saisissez le nom du compte.',
    'use yyyy-mm-dd.':'Utilisez le format AAAA-MM-JJ.',
    'enter a tax name and rate.':'Saisissez le nom et le taux de taxe.',
    'enter recurring transaction details.':'Saisissez les détails de l’opération récurrente.',
    'enter an opening balance.':'Saisissez le solde initial.',
    'accounting rebuild completed for records that did not already have ledger entries.':'La reconstruction comptable est terminée pour les opérations qui ne possédaient pas déjà d’écritures.',
    'the write-off quantity cannot exceed the current stock.':'La quantité mise au rebut ne peut pas dépasser le stock actuel.',
    'the product must have a positive unit cost before its stock value can be adjusted.':'Le produit doit avoir un coût unitaire positif avant tout ajustement de sa valeur de stock.',
    'pdf engine is not available.':'Le moteur PDF n’est pas disponible.'
  });
  phraseFragments.rw.push(
    ['Retry ','Ongera ugerageze kohereza '],
    [' · attempts: ',' · inshuro zo kugerageza: '],
    ['Next retry: ','Kongera kugerageza: '],
    ['Payment exceeds the outstanding balance of ','Ubwishyu burenze amafaranga yari asigaye kwishyurwa: '],
    ['This invoice will exceed the customer credit limit of ','Iyi nyemezabuguzi irarenza umubare ntarengwa w’umwenda w’umukiriya: '],
    ['Remove ','Kuraho '],['? This cannot be undone.','? Ibi ntibishobora gusubizwa inyuma.'],
    ['Expense deleted, but the accounting reversal could not be posted: ','Amafaranga yakoreshejwe yasibwe, ariko impinduka mu ibaruramari ntizashoboye kwandikwa: '],
    ['Cash movement saved, but its accounting entry could not be posted: ','Igikorwa cy’amafaranga cyabitswe, ariko ibyanditswe mu ibaruramari ntibyashoboye kwandikwa: '],
    ['Expense was saved, but its accounting entry could not be posted: ','Amafaranga yakoreshejwe yabitswe, ariko ibyanditswe mu ibaruramari ntibyashoboye kwandikwa: ']
  );
  phraseFragments.rw.push(
    ['Void ','Hagarika '],['entire invoice ','inyemezabuguzi yose '],['this sale?','iri gurisha?'],
    ['Total:','Igiteranyo:'],['Reason:','Impamvu:'],['Product','Igicuruzwa'],
    ['No sales in the selected date range.','Nta byagurishijwe muri iki gihe wahisemo.'],
    ['No reason recorded','Nta mpamvu yanditswe'],['Voided','Byahagaritswe'],
    ['Sale voided with stock and accounting reversal recorded.','Igurisha ryahagaritswe, ububiko n’ibaruramari birakosowe.'],
    ['Invoice ','Inyemezabuguzi '],['voided with stock and accounting reversal recorded.','ryahagaritswe, ububiko n’ibaruramari birakosowe.'],
    ['This sale is linked to an accounting invoice. Void or credit the invoice and process any payment refund first.','Iri gurisha rifitanye isano n’inyemezabuguzi y’ibaruramari. Banza uhagarike inyemezabuguzi cyangwa ukore inyandiko yo kugabanya umwenda, unakemure gusubiza ubwishyu.']
  );
  phraseFragments.fr.push(
    ['Void ','Annuler '],['entire invoice ','la facture entière '],['this sale?','cette vente ?'],
    ['Total:','Total :'],['Reason:','Motif :'],['Product','Produit'],
    ['No sales in the selected date range.','Aucune vente pour la période sélectionnée.'],
    ['No reason recorded','Aucun motif enregistré'],['Voided','Annulée'],
    ['Sale voided with stock and accounting reversal recorded.','Vente annulée ; le stock et les écritures comptables ont été contrepassés.'],
    ['Invoice ','Facture '],['voided with stock and accounting reversal recorded.','annulée ; le stock et les écritures comptables ont été contrepassés.'],
    ['This sale is linked to an accounting invoice. Void or credit the invoice and process any payment refund first.','Cette vente est liée à une facture comptable. Annulez ou créditez d’abord la facture et traitez tout remboursement de paiement.']
  );
  phraseFragments.fr.push(
    ['Retry ','Réessayer '],
    [' · attempts: ',' · tentatives : '],
    ['Next retry: ','Prochaine tentative : '],
    ['Payment exceeds the outstanding balance of ','Le paiement dépasse le solde restant dû de '],
    ['This invoice will exceed the customer credit limit of ','Cette facture dépassera la limite de crédit du client de '],
    ['Remove ','Supprimer '],['? This cannot be undone.',' ? Cette action est irréversible.'],
    ['Expense deleted, but the accounting reversal could not be posted: ','Dépense supprimée, mais la contrepassation comptable n’a pas pu être enregistrée : '],
    ['Cash movement saved, but its accounting entry could not be posted: ','Mouvement de trésorerie enregistré, mais son écriture comptable n’a pas pu être enregistrée : '],
    ['Expense was saved, but its accounting entry could not be posted: ','Dépense enregistrée, mais son écriture comptable n’a pas pu être enregistrée : ']
  );
  Object.assign(dictionaries.rw,{
    'email confirmation may be required before first sign-in. if the message does not arrive, check spam or resend it.':'Mbere yo kwinjira bwa mbere ushobora gusabwa kwemeza imeyili. Niba ubutumwa butagezeho, reba muri spam cyangwa wongere wohereze ubusabe.',
    'for security, sh ericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Ku mpamvu z’umutekano, Shericeri ntigaragaza imeyili ya konti muri browser. Banza urebe aho ubika amagambo y’ibanga cyangwa konti zabitswe muri browser. Niba utarayimenya, ohereza ubusabe bwo kugarura konti ukoresheje amakuru y’ubucuruzi.',
    'for security, shericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Ku mpamvu z’umutekano, Shericeri ntigaragaza imeyili ya konti muri browser. Banza urebe aho ubika amagambo y’ibanga cyangwa konti zabitswe muri browser. Niba utarayimenya, ohereza ubusabe bwo kugarura konti ukoresheje amakuru y’ubucuruzi.',
    'support can verify the request against your business record. this form does not reveal the stored account email.':'Abashinzwe ubufasha bashobora kugenzura ubusabe bakoresheje amakuru y’ubucuruzi. Iyi fomu ntigaragaza imeyili yabitswe kuri konti.',
    'this profile powers your dashboard, accounting, inventory, forecasts and ai features. country and currency are required.':'Aya makuru akoreshwa mu ncamake y’ubucuruzi, ibaruramari, ububiko, iteganyamari n’imikorere ya AI. Igihugu n’ifaranga ni ngombwa.',
    'record sales and expenses, keep inventory current, and ask the ai what to do next. synced live to your account.':'Andika ibyagurishijwe n’amafaranga yakoreshejwe, uhore uvugurura ububiko, unabaze AI icyo wakora gikurikiraho. Amakuru ahita ajya kuri konti yawe.',
    'selling price / unit ( rwf )':'Igiciro cyo kugurisha kuri kimwe (RWF)','cost / unit ( rwf )':'Ikiguzi kuri kimwe (RWF)',
    '＋ add more products':'＋ Ongeraho ibindi bicuruzwa',
    'stock movement report':'Raporo y’imigendekere y’ibicuruzwa mu bubiko',
    'opening and closing quantities, receipts, sales, returns, void reversals, adjustments and write-offs.':'Umubare watangiriyeho n’uwasigaye, ibyinjijwe, ibyagurishijwe, ibyagaruwe, ibyahagaritswe n’ibikosorwa cyangwa ibyakuwe mu bubiko.',
    'from date':'Kuva ku itariki','to date':'Kugeza ku itariki','load movement report':'Fungura raporo y’imigendekere y’ibicuruzwa',
    'record return, write-off or adjustment':'Andika ibyagaruwe, ibyakuwe mu bubiko cyangwa ikosora',
    'movement type':'Ubwoko bw’igikorwa','customer return (stock in)':'Ibyagaruwe n’umukiriya (byongera ububiko)',
    'supplier return (stock out)':'Ibyasubijwe umugemura (bigabanya ububiko)',
    'write-off / damaged stock':'Ibyangiritse cyangwa byakuwe mu bubiko',
    'manual adjustment':'Ikosora ryakozwe n’intoki','adjustment direction':'Icyerekezo cy’ikosora',
    'decrease stock':'Gabanya ibiri mu bubiko','increase stock':'Ongera ibiri mu bubiko',
    'reason (required)':'Impamvu (birakenewe)','record movement':'Andika igikorwa',
    'export your inventory to share or back up. import a spreadsheet, pdf, or a photo of a stock list — the ai reads and organizes it, and merges anything matching a product you already have instead of duplicating it.':'Ohereza hanze urutonde rw’ububiko kugira ngo urusangize abandi cyangwa urubike. Injiza urupapuro rwa Excel, PDF cyangwa ifoto y’urutonde rw’ibicuruzwa. AI irabisoma ikabitegura, ikanahuza ibicuruzwa bihuye n’ibisanzweho aho kubyongera kabiri.',
    'amount ( rwf )':'Amafaranga (RWF)',
    'optional — track individual customers when it\'s useful. most sales can stay anonymous.':'Si ngombwa — andika amakuru y’umukiriya igihe bikenewe. Ibyinshi mu byagurishijwe ushobora kutagaragaza umukiriya.',
    'simple projections from your recent sales — not statistical modeling, just plain averages over your real history.':'Iteganyamibare ryoroshye rishingiye ku byagurishijwe vuba aha — ni impuzandengo y’amakuru yawe nyakuri, si imibare y’isesengura rikomeye.',
    'hello! i\'m your business advisor. ask me:':'Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza uti:',
    'how am i doing? ,':'Ubucuruzi bwanjye buhagaze bute? ,',
    'what should i restock? ,':'Ni ibihe bicuruzwa ngomba kongera mu bubiko? ,',
    'which products make the most profit? , or':'Ni ibihe bicuruzwa binyungukira cyane? , cyangwa',
    'your voice-to-voice finance & business darling.':'Umufasha wawe uvugana nawe ku bijyanye n’imari n’ubucuruzi.',
    'v13.0 offline-first: merchant data + memory + customers + forecasting foundation; english/french continue online/offline where device engines are available; kinyarwanda offline voice uses the installed platform voice bridge (android, iphone/ipad, windows, or another supported native host) and local merchant data.':'V13.0: ikora no kuri interineti itariho. Ishingiye ku makuru y’ubucuruzi, ibyo Shericeri yibuka, abakiriya n’iteganyamibare. Icyongereza n’igifaransa bikora kuri interineti cyangwa bitayihari igihe igikoresho kibishyigikira. Ikinyarwanda kitari kuri interineti gikoresha uburyo bw’ijwi bwashyizwe mu gikoresho n’amakuru y’ubucuruzi abitswe kuri telefoni.',
    'this temporary test isolates browser audio transport to the advisor function. it does not call groq, ai, tts, or change your business data.':'Iri gerageza ry’igihe gito rireba gusa kohereza amajwi ava muri browser ajya kuri serivisi y’umujyanama. Ntirikoresha Groq, AI cyangwa TTS, kandi ntirihindura amakuru y’ubucuruzi.',
    'voice is language-locked: sh ericeri speaks one selected language at a time. english and french use android/browser tts; kinyarwanda requires the local sherpa-onnx tts bridge for spoken output on devices without a kinyarwanda voice.':'Ijwi rikoresha ururimi rumwe wahisemo. Icyongereza n’igifaransa bikoresha TTS ya Android cyangwa browser. Ku bikoresho bidafite ijwi ry’Ikinyarwanda, ijwi ry’Ikinyarwanda risaba Sherpa-ONNX TTS yashyizwe mu gikoresho.',
    'voice is language-locked: shericeri speaks one selected language at a time. english and french use android/browser tts; kinyarwanda requires the local sherpa-onnx tts bridge for spoken output on devices without a kinyarwanda voice.':'Ijwi rikoresha ururimi rumwe wahisemo. Icyongereza n’igifaransa bikoresha TTS ya Android cyangwa browser. Ku bikoresho bidafite ijwi ry’Ikinyarwanda, ijwi ry’Ikinyarwanda risaba Sherpa-ONNX TTS yashyizwe mu gikoresho.',
    'sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let\'s talk.':'Shericeri ni hano kugufasha mu by’imari, ibaruramari n’isesengura ry’ubucuruzi. Kanda kuri mikoro tuganire.',
    'the numbers shown across the app come from the same business data, whether recorded online or offline.':'Imibare igaragara muri porogaramu yose iva ku makuru amwe y’ubucuruzi, yaba yaranditswe kuri interineti cyangwa itariho.',
    'unit cost ( rwf )':'Ikiguzi cya kimwe (RWF)','budget ( rwf )':'Ingengo y’imari (RWF)',
    'ask for an ai business insight. online mode can use the cloud advisor; offline mode uses deterministic analysis of saved business data.':'Saba AI kugusesengurira ubucuruzi. Iyo interineti ihari, ikoresha umujyanama wo kuri seriveri; iyo itariho, isesengura amakuru y’ubucuruzi yabitswe kuri telefoni.',
    'simple bookkeeping: invoices, bills, payments, cash & bank, tax and recurring money — all backed by the double-entry ledger.':'Ibaruramari ryoroheje: inyemezabuguzi, fagitire, ubwishyu, amafaranga yo mu ntoki na banki, imisoro n’ibikorwa by’amafaranga bisubiramo — byose byandikwa mu bitabo by’ibaruramari by’impande ebyiri.',
    'view inventory valuation and cogs':'Reba agaciro k’ibicuruzwa biri mu bubiko n’ikiguzi cy’ibyagurishijwe',
    'signed-in devices':'Ibikoresho byinjiye kuri konti',
    'revoke an individual staff session. revoked devices are denied on their next server request.':'Hagarika sesiyo y’igikoresho cy’umukozi umwe. Igikoresho cyahagaritswe ntikizongera kwemererwa igihe kizongera gusaba seriveri.',
    'could not verify the linked invoice and payments. no changes were made.':'Ntibyashobotse kugenzura inyemezabuguzi n’ubwishyu bifitanye isano. Nta mpinduka zakozwe.'
  });
  Object.assign(dictionaries.fr,{
    'email confirmation may be required before first sign-in. if the message does not arrive, check spam or resend it.':'Une confirmation de l’adresse e-mail peut être requise avant la première connexion. Si le message n’arrive pas, vérifiez les courriers indésirables ou renvoyez-le.',
    'for security, shericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Pour des raisons de sécurité, Shericeri n’affiche pas l’adresse e-mail du compte dans le navigateur. Vérifiez d’abord votre gestionnaire de mots de passe ou les comptes enregistrés. Si vous ne la retrouvez pas, envoyez une demande de récupération avec les informations de votre entreprise.',
    'support can verify the request against your business record. this form does not reveal the stored account email.':'L’assistance peut vérifier la demande à partir des informations de votre entreprise. Ce formulaire ne révèle pas l’adresse e-mail enregistrée.',
    'this profile powers your dashboard, accounting, inventory, forecasts and ai features. country and currency are required.':'Ce profil alimente votre tableau de bord, votre comptabilité, votre stock, vos prévisions et les fonctions d’IA. Le pays et la devise sont obligatoires.',
    'record sales and expenses, keep inventory current, and ask the ai what to do next. synced live to your account.':'Enregistrez les ventes et les dépenses, tenez le stock à jour et demandez à l’IA quelle action entreprendre. Les données sont synchronisées avec votre compte.',
    'selling price / unit ( rwf )':'Prix de vente unitaire (RWF)','cost / unit ( rwf )':'Coût unitaire (RWF)',
    '＋ add more products':'＋ Ajouter d’autres produits',
    'direct cash movement summary. transfers between cash, bank and mobile-money accounts are excluded.':'Incamake y’uko amafaranga yinjiye n’uko yasohotse. Ihererekanya hagati y’amafaranga mu ntoki, kuri banki na Mobile Money ntiribariwemo.','opening cash and cash equivalents':'Amafaranga n’ibihwanye na yo byari bihari mu ntangiriro','cash inflows in period':'Amafaranga yinjiye muri iki gihe','cash outflows in period':'Amafaranga yasohotse muri iki gihe','net cash flow in period':'Amafaranga asigaye yinjiye muri iki gihe','closing cash and cash equivalents':'Amafaranga n’ibihwanye na yo bisigaye','cash movement reconciles.':'Imigendekere y’amafaranga irahuye.','cash movement does not reconcile. difference:':'Imigendekere y’amafaranga ntihuye. Itandukaniro:',
    'what changed / amount':'Icyahindutse / amafaranga','recent audit trail':'Amateka y’ibikorwa aheruka',
    'permissions — select or clear responsibilities':'Uburenganzira — hitamo cyangwa ukureho inshingano','phone (international format)':'Telefoni (mu miterere mpuzamahanga)','e.g. cashier, stock counts':'Urugero: kwishyura abakiriya, kubara ububiko','e.g. morning shift, stock receiving, daily cash close':'Urugero: akazi ko mu gitondo, kwakira ibicuruzwa, kubara amafaranga ya buri munsi',
    'edit team access':'Hindura uburenganzira bw’umukozi','view sales':'Kureba ibyagurishijwe','record sales':'Kwandika igurisha','edit / void sales':'Guhindura cyangwa guhagarika igurisha','view inventory':'Kureba ububiko','manage inventory':'Gucunga ububiko','view inventory costs':'Kureba igiciro cy’ibicuruzwa','view expenses':'Kureba amafaranga yakoreshejwe','manage expenses':'Gucunga amafaranga yakoreshejwe','view financial reports':'Kureba raporo z’imari','manage accounting and finance':'Gucunga ibaruramari n’imari','view customers':'Kureba abakiriya','manage customers':'Gucunga abakiriya','view suppliers':'Kureba abagemura','manage suppliers':'Gucunga abagemura','view audit trail':'Kureba amateka y’ibikorwa','manage team access':'Gucunga uburenganzira bw’abakozi','save access':'Bika uburenganzira','close':'Funga','cancel':'Reka','changes apply on the next server request':'Impinduka zitangira gukurikizwa ku busabe bukurikira bwo kuri seriveri','keep at least one login method: email or phone.':'Ugomba gusigarana uburyo nibura bumwe bwo kwinjira: imeyili cyangwa telefoni.',
    'direct cash movement summary. transfers between cash, bank and mobile-money accounts are excluded.':'Résumé des mouvements de trésorerie. Les transferts entre caisse, banque et mobile money sont exclus.','opening cash and cash equivalents':'Trésorerie et équivalents à l’ouverture','cash inflows in period':'Entrées de trésorerie de la période','cash outflows in period':'Sorties de trésorerie de la période','net cash flow in period':'Flux net de trésorerie de la période','closing cash and cash equivalents':'Trésorerie et équivalents à la clôture','cash movement reconciles.':'Les mouvements de trésorerie sont rapprochés.','cash movement does not reconcile. difference:':'Les mouvements de trésorerie ne sont pas rapprochés. Écart :',
    'what changed / amount':'Modification / montant','recent audit trail':'Journal d’audit récent',
    'permissions — select or clear responsibilities':'Autorisations — sélectionner ou retirer des responsabilités','phone (international format)':'Téléphone (format international)','e.g. cashier, stock counts':'Ex. : caisse, comptage du stock','e.g. morning shift, stock receiving, daily cash close':'Ex. : équipe du matin, réception des marchandises, clôture de caisse quotidienne',
    'edit team access':'Modifier les accès du personnel','view sales':'Consulter les ventes','record sales':'Enregistrer des ventes','edit / void sales':'Modifier / annuler des ventes','view inventory':'Consulter le stock','manage inventory':'Gérer le stock','view inventory costs':'Consulter les coûts du stock','view expenses':'Consulter les dépenses','manage expenses':'Gérer les dépenses','view financial reports':'Consulter les rapports financiers','manage accounting and finance':'Gérer la comptabilité et les finances','view customers':'Consulter les clients','manage customers':'Gérer les clients','view suppliers':'Consulter les fournisseurs','manage suppliers':'Gérer les fournisseurs','view audit trail':'Consulter le journal d’audit','manage team access':'Gérer les accès du personnel','save access':'Enregistrer les accès','close':'Fermer','cancel':'Annuler','changes apply on the next server request':'Les modifications prennent effet à la prochaine requête au serveur','keep at least one login method: email or phone.':'Conservez au moins un moyen de connexion : e-mail ou téléphone.',
    'forgot your pin? ask your owner, admin or an authorized manager to reset it securely. do not share your pin with anyone.':'Vous avez oublié votre code PIN ? Demandez au propriétaire, à l’administrateur ou à un responsable autorisé de le réinitialiser. Ne partagez jamais votre PIN.',
    'staff pin reset successfully.':'Le code PIN du membre du personnel a été réinitialisé.','resetting staff pin securely…':'Réinitialisation sécurisée du code PIN en cours…',
    'the new pin must contain 6 to 8 digits.':'Le nouveau code PIN doit contenir de 6 à 8 chiffres.',
    'stock movement report':'Rapport des mouvements de stock',
    'opening and closing quantities, receipts, sales, returns, void reversals, adjustments and write-offs.':'Quantités initiales et finales, réceptions, ventes, retours, annulations, ajustements et sorties de stock.',
    'from date':'Date de début','to date':'Date de fin','load movement report':'Charger le rapport des mouvements',
    'record return, write-off or adjustment':'Enregistrer un retour, une sortie ou un ajustement',
    'movement type':'Type de mouvement','customer return (stock in)':'Retour client (entrée en stock)',
    'supplier return (stock out)':'Retour fournisseur (sortie de stock)',
    'write-off / damaged stock':'Mise au rebut / stock endommagé',
    'manual adjustment':'Ajustement manuel','adjustment direction':'Sens de l’ajustement',
    'decrease stock':'Diminuer le stock','increase stock':'Augmenter le stock',
    'reason (required)':'Motif (obligatoire)','record movement':'Enregistrer le mouvement',
    'export your inventory to share or back up. import a spreadsheet, pdf, or a photo of a stock list — the ai reads and organizes it, and merges anything matching a product you already have instead of duplicating it.':'Exportez votre inventaire pour le partager ou le sauvegarder. Importez un tableur, un PDF ou une photo de liste de stock. L’IA lit et organise les données, puis fusionne les produits correspondants au lieu de créer des doublons.',
    'amount ( rwf )':'Montant (RWF)',
    'optional — track individual customers when it\'s useful. most sales can stay anonymous.':'Facultatif — suivez les clients individuellement lorsque c’est utile. La plupart des ventes peuvent rester anonymes.',
    'simple projections from your recent sales — not statistical modeling, just plain averages over your real history.':'Des projections simples fondées sur vos ventes récentes : des moyennes calculées à partir de votre historique réel, sans modélisation statistique.',
    'hello! i\'m your business advisor. ask me:':'Bonjour ! Je suis votre conseiller commercial. Demandez-moi :',
    'how am i doing? ,':'Comment se porte mon activité ? ,',
    'what should i restock? ,':'Quels produits dois-je réapprovisionner ? ,',
    'which products make the most profit? , or':'Quels produits sont les plus rentables ? , ou',
    'your voice-to-voice finance & business darling.':'Votre assistante vocale dédiée à la finance et aux affaires.',
    'v13.0 offline-first: merchant data + memory + customers + forecasting foundation; english/french continue online/offline where device engines are available; kinyarwanda offline voice uses the installed platform voice bridge (android, iphone/ipad, windows, or another supported native host) and local merchant data.':'V13.0 : fonctionnement prioritaire hors ligne, fondé sur les données commerciales, la mémoire, les clients et les prévisions. L’anglais et le français fonctionnent en ligne ou hors ligne lorsque le moteur vocal de l’appareil le permet. La voix kinyarwanda hors ligne utilise le pont vocal installé sur l’appareil et les données locales.',
    'this temporary test isolates browser audio transport to the advisor function. it does not call groq, ai, tts, or change your business data.':'Ce test temporaire vérifie uniquement le transport audio du navigateur vers le service de conseil. Il n’appelle ni Groq, ni l’IA, ni le TTS et ne modifie aucune donnée commerciale.',
    'voice is language-locked: shericeri speaks one selected language at a time. english and french use android/browser tts; kinyarwanda requires the local sherpa-onnx tts bridge for spoken output on devices without a kinyarwanda voice.':'La voix utilise une seule langue sélectionnée à la fois. L’anglais et le français utilisent le TTS d’Android ou du navigateur. Sur les appareils sans voix kinyarwanda, la synthèse nécessite le pont local Sherpa-ONNX TTS.',
    'sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let\'s talk.':'Shericeri est à votre service pour la finance, la comptabilité et l’analyse commerciale. Touchez le micro et parlons.',
    'the numbers shown across the app come from the same business data, whether recorded online or offline.':'Les chiffres affichés dans toute l’application proviennent des mêmes données commerciales, enregistrées en ligne ou hors ligne.',
    'unit cost ( rwf )':'Coût unitaire (RWF)','budget ( rwf )':'Budget (RWF)',
    'ask for an ai business insight. online mode can use the cloud advisor; offline mode uses deterministic analysis of saved business data.':'Demandez une analyse commerciale par IA. En ligne, l’application utilise le conseiller cloud ; hors ligne, elle analyse les données commerciales enregistrées.',
    'simple bookkeeping: invoices, bills, payments, cash & bank, tax and recurring money — all backed by the double-entry ledger.':'Comptabilité simplifiée : factures, factures fournisseurs, paiements, caisse et banque, taxes et opérations récurrentes, avec une comptabilité en partie double.',
    'view inventory valuation and cogs':'Voir la valorisation du stock et le coût des marchandises vendues',
    'signed-in devices':'Appareils connectés',
    'revoke an individual staff session. revoked devices are denied on their next server request.':'Révoquez la session d’un appareil du personnel. L’appareil révoqué sera refusé lors de sa prochaine requête au serveur.',
    'could not verify the linked invoice and payments. no changes were made.':'Impossible de vérifier la facture associée et ses paiements. Aucune modification n’a été effectuée.'
  });
  Object.assign(dictionaries.rw,{'restock':'Rangura','restock / reorder':'Rangura','favorite':'gikunzwe','☆ favorite':'☆ gikunzwe','★ favorite':'★ gikunzwe','healthy':'irahagije','health':'irahagije','add new product':'Ongeramo Igicuruzwa gishya','＋ add new product':'Ongeramo Igicuruzwa gishya','add product':'Ongeramo Igicuruzwa gishya','update product':'Hindura igicuruzwa','update/add product':'Hindura/Ongeramo','download':'dawunilodi','export':'dawunilodi','download / export':'dawunilodi','import':'Shyiramo','supplier':'uranguza','suppliers':'Abaranguza','time':'igihe','view details':'reba detaye','low stock items':'Sitoke nke','low-stock items':'Sitoke nke'});
  Object.assign(dictionaries.rw,{
    '/ʃɛ.ɹi.tʃɛ.ɹi/ — your voice-to-voice finance & business darling.':'/ʃɛ.ɹi.tʃɛ.ɹi/ — umufasha wawe uvugana nawe ku bijyanye n’imari n’ubucuruzi.'
  });
  Object.assign(dictionaries.fr,{
    '/ʃɛ.ɹi.tʃɛ.ɹi/ — your voice-to-voice finance & business darling.':'/ʃɛ.ɹi.tʃɛ.ɹi/ — votre assistante vocale dédiée à la finance et aux affaires.'
  });
  Object.assign(dictionaries.rw,{
    'there are no blocked activities.':'Nta bikorwa byahagaze.',
    'choose a product and enter a valid quantity and price.':'Hitamo igicuruzwa, wandike umubare n’igiciro byemewe.',
    'no completed receipt is available yet.':'Nta nyemezabwishyu yarangiye iraboneka kugeza ubu.',
    'allow pop-ups to print the receipt.':'Emera gufungura utudirishya kugira ngo ucape inyemezabwishyu.',
    'you do not have permission to add or edit products.':'Ntabwo wemerewe kongeraho cyangwa guhindura ibicuruzwa.',
    'only a manager, admin or owner can edit existing products.':'Guhindura ibicuruzwa biriho byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi.',
    'a reason is required to edit a product.':'Ugomba gutanga impamvu yo guhindura igicuruzwa.',
    'only a manager, admin or owner with inventory access can delete products.':'Gusiba ibicuruzwa byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite uburenganzira ku bubiko.',
    'a reason is required to delete a product.':'Ugomba gutanga impamvu yo gusiba igicuruzwa.',
    'only an authorized manager, admin or owner can record stock adjustments.':'Guhindura umubare w’ibiri mu bubiko byemewe gusa ku muyobozi wabiherewe uburenganzira, admin cyangwa nyir’ubucuruzi.',
    'choose a product, enter a quantity and provide a clear reason.':'Hitamo igicuruzwa, wandike umubare n’impamvu isobanutse.',
    'the movement would make stock negative.':'Iki gikorwa cyatuma umubare w’ibicuruzwa mu bubiko uba munsi ya zeru.',
    'only a manager, admin or owner can change sales favorites.':'Guhindura ibyatoranyijwe mu byagurishijwe byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi.',
    'you do not have permission to record expenses.':'Ntabwo wemerewe kwandika amafaranga yakoreshejwe.',
    'expense recorded.':'Amafaranga yakoreshejwe yanditswe.',
    'only a manager, admin or owner with expense access can delete expenses.':'Gusiba amafaranga yakoreshejwe byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite ubwo burenganzira.',
    'a reason is required to delete an expense.':'Ugomba gutanga impamvu yo gusiba amafaranga yakoreshejwe.',
    'you do not have permission to add customers.':'Ntabwo wemerewe kongeraho abakiriya.',
    'customer added.':'Umukiriya yongeweho.',
    'only a manager, admin or owner with customer access can remove customers.':'Gukuraho abakiriya byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite ubwo burenganzira.',
    'you do not have permission to add suppliers.':'Ntabwo wemerewe kongeraho abagemura ibicuruzwa.',
    'only a manager, admin or owner with supplier access can remove suppliers.':'Gukuraho abagemura ibicuruzwa byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite ubwo burenganzira.',
    'you do not have permission to record purchases.':'Ntabwo wemerewe kwandika ibyaguzwe.',
    'only a manager, admin or owner with inventory access can delete purchases.':'Gusiba ibyaguzwe byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite uburenganzira ku bubiko.',
    'you do not have permission to record cash movements.':'Ntabwo wemerewe kwandika ibikorwa by’amafaranga.',
    'only a manager, admin or owner with finance access can delete cash movements.':'Gusiba ibikorwa by’amafaranga byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite uburenganzira ku mari.',
    'you do not have permission to manage budgets.':'Ntabwo wemerewe gucunga ingengo y’imari.',
    'only a manager, admin or owner with finance access can delete budgets.':'Gusiba ingengo y’imari byemewe gusa ku muyobozi, admin cyangwa nyir’ubucuruzi ufite uburenganzira ku mari.',
    'adjustment recorded.':'Ikosora ryanditswe.',
    'the start date must be on or before the end date.':'Itariki yo gutangira igomba kuba mbere cyangwa kungana n’itariki yo kurangiza.',
    'could not load your data and no local copy is available yet: ':'Ntibyashobotse gufungura amakuru yawe kandi nta kopi yabitswe kuri iki gikoresho iraboneka: ',
    'photo saved locally but failed to upload: ':'Ifoto yabitswe kuri iki gikoresho ariko koherezwa kuri seriveri byanze: ',
    'comma-separated permission keys. available: view_sales, create_sale, manage_sales, view_inventory, manage_inventory, view_expenses, manage_expenses, view_financial_reports, manage_finance, view_customers, manage_customers, view_suppliers, manage_suppliers, view_audit_log, manage_team':'Andika urufunguzo rw’uburenganzira utandukanyije koma. Zishoboka: kureba ibyagurishijwe, kwandika igurisha, gucunga igurisha, kureba ububiko, gucunga ububiko, kureba amafaranga yakoreshejwe, gucunga amafaranga yakoreshejwe, kureba raporo z’imari, gucunga imari, kureba abakiriya, gucunga abakiriya, kureba abagemura, gucunga abagemura, kureba amateka y’ibikorwa no gucunga abakozi.',
    'this will replace the core business records in your account with the imported backup. new v14 records included in the backup will also be restored. continue?':'Ibi bizasimbuza amakuru y’ingenzi y’ubucuruzi kuri konti yawe hakoreshejwe kopi winjiza. Amakuru mashya ya V14 ari muri iyo kopi na yo azagarurwa. Urashaka gukomeza?',
    'please choose an image file.':'Hitamo dosiye y’ifoto.',
    'could not create the ledger account for this cash/bank account.':'Ntibyashobotse gukora konti y’ibaruramari ijyanye n’iyi konti y’amafaranga cyangwa banki.',
    'reconciled through date (yyyy-mm-dd):':'Itariki inyandiko za banki zahurijweho (YYYY-MM-DD):',
    'statement balance:':'Amafaranga agaragara ku nyandiko ya banki:',
    'rebuild missing accounting entries from existing sales, purchases and expenses? existing entries will be preserved; duplicates are skipped.':'Ongera wubake ibyanditswe mu ibaruramari bibura uhereye ku byagurishijwe, ibyaguzwe n’amafaranga yakoreshejwe? Ibyanditswe bisanzweho bizagumaho; ibyasubiwemo ntibizongerwa.',
    'this adjustment date is inside a locked accounting period.':'Iyi tariki y’ikosora iri mu gihe cy’ibaruramari cyafunzwe.',
    'choose a product and enter a positive quantity for a stock adjustment.':'Hitamo igicuruzwa wandike umubare urenze zeru kugira ngo ukosore ububiko.',
    'enter a positive amount and choose a cash/bank account.':'Andika amafaranga arenze zeru uhitemo konti y’amafaranga cyangwa banki.',
    'this expense cannot be deleted while its accounting period is locked.':'Aya mafaranga yakoreshejwe ntashobora gusibwa igihe cy’ibaruramari cyafunzwe.',
    'record this expense?':'Andika aya mafaranga yakoreshejwe?',
    'add this customer?':'Ongeraho uyu mukiriya?',
    'confirm sale?':'Emeza igurisha?'
  });
  Object.assign(dictionaries.fr,{
    'there are no blocked activities.':'Aucune opération n’est bloquée.',
    'choose a product and enter a valid quantity and price.':'Choisissez un produit et saisissez une quantité et un prix valides.',
    'no completed receipt is available yet.':'Aucun reçu finalisé n’est encore disponible.',
    'allow pop-ups to print the receipt.':'Autorisez les fenêtres contextuelles pour imprimer le reçu.',
    'you do not have permission to add or edit products.':'Vous n’êtes pas autorisé à ajouter ou modifier des produits.',
    'only a manager, admin or owner can edit existing products.':'Seuls un responsable, un administrateur ou le propriétaire peuvent modifier les produits existants.',
    'a reason is required to edit a product.':'Un motif est obligatoire pour modifier un produit.',
    'only a manager, admin or owner with inventory access can delete products.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits de stock peuvent supprimer des produits.',
    'a reason is required to delete a product.':'Un motif est obligatoire pour supprimer un produit.',
    'only an authorized manager, admin or owner can record stock adjustments.':'Seuls un responsable autorisé, un administrateur ou le propriétaire peuvent enregistrer des ajustements de stock.',
    'choose a product, enter a quantity and provide a clear reason.':'Choisissez un produit, saisissez une quantité et indiquez un motif précis.',
    'the movement would make stock negative.':'Ce mouvement ferait passer le stock en dessous de zéro.',
    'only a manager, admin or owner can change sales favorites.':'Seuls un responsable, un administrateur ou le propriétaire peuvent modifier les favoris de vente.',
    'you do not have permission to record expenses.':'Vous n’êtes pas autorisé à enregistrer des dépenses.',
    'expense recorded.':'Dépense enregistrée.',
    'only a manager, admin or owner with expense access can delete expenses.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits sur les dépenses peuvent les supprimer.',
    'a reason is required to delete an expense.':'Un motif est obligatoire pour supprimer une dépense.',
    'you do not have permission to add customers.':'Vous n’êtes pas autorisé à ajouter des clients.',
    'customer added.':'Client ajouté.',
    'only a manager, admin or owner with customer access can remove customers.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits clients peuvent supprimer des clients.',
    'you do not have permission to add suppliers.':'Vous n’êtes pas autorisé à ajouter des fournisseurs.',
    'only a manager, admin or owner with supplier access can remove suppliers.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits fournisseurs peuvent supprimer des fournisseurs.',
    'you do not have permission to record purchases.':'Vous n’êtes pas autorisé à enregistrer des achats.',
    'only a manager, admin or owner with inventory access can delete purchases.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits de stock peuvent supprimer des achats.',
    'you do not have permission to record cash movements.':'Vous n’êtes pas autorisé à enregistrer des mouvements de trésorerie.',
    'only a manager, admin or owner with finance access can delete cash movements.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits financiers peuvent supprimer des mouvements de trésorerie.',
    'you do not have permission to manage budgets.':'Vous n’êtes pas autorisé à gérer les budgets.',
    'only a manager, admin or owner with finance access can delete budgets.':'Seuls un responsable, un administrateur ou le propriétaire disposant des droits financiers peuvent supprimer des budgets.',
    'adjustment recorded.':'Ajustement enregistré.',
    'the start date must be on or before the end date.':'La date de début doit être antérieure ou égale à la date de fin.',
    'could not load your data and no local copy is available yet: ':'Impossible de charger vos données et aucune copie locale n’est encore disponible : ',
    'photo saved locally but failed to upload: ':'Photo enregistrée localement, mais échec du téléversement : ',
    'comma-separated permission keys. available: view_sales, create_sale, manage_sales, view_inventory, manage_inventory, view_expenses, manage_expenses, view_financial_reports, manage_finance, view_customers, manage_customers, view_suppliers, manage_suppliers, view_audit_log, manage_team':'Saisissez les clés d’autorisation séparées par des virgules. Options : consulter les ventes, enregistrer une vente, gérer les ventes, consulter le stock, gérer le stock, consulter les dépenses, gérer les dépenses, consulter les rapports financiers, gérer les finances, consulter les clients, gérer les clients, consulter les fournisseurs, gérer les fournisseurs, consulter la piste d’audit et gérer l’équipe.',
    'this will replace the core business records in your account with the imported backup. new v14 records included in the backup will also be restored. continue?':'Cette opération remplacera les principales données commerciales de votre compte par la sauvegarde importée. Les nouveaux enregistrements V14 inclus dans la sauvegarde seront également restaurés. Continuer ?',
    'please choose an image file.':'Veuillez choisir un fichier image.',
    'could not create the ledger account for this cash/bank account.':'Impossible de créer le compte comptable associé à ce compte de caisse ou bancaire.',
    'reconciled through date (yyyy-mm-dd):':'Date de rapprochement (AAAA-MM-JJ) :',
    'statement balance:':'Solde indiqué sur le relevé :',
    'rebuild missing accounting entries from existing sales, purchases and expenses? existing entries will be preserved; duplicates are skipped.':'Reconstruire les écritures comptables manquantes à partir des ventes, achats et dépenses existants ? Les écritures existantes seront conservées et les doublons ignorés.',
    'this adjustment date is inside a locked accounting period.':'La date de cet ajustement se trouve dans une période comptable clôturée.',
    'choose a product and enter a positive quantity for a stock adjustment.':'Choisissez un produit et saisissez une quantité positive pour ajuster le stock.',
    'enter a positive amount and choose a cash/bank account.':'Saisissez un montant positif et choisissez un compte de caisse ou bancaire.',
    'this expense cannot be deleted while its accounting period is locked.':'Cette dépense ne peut pas être supprimée tant que sa période comptable est clôturée.',
    'record this expense?':'Enregistrer cette dépense ?',
    'add this customer?':'Ajouter ce client ?',
    'confirm sale?':'Confirmer la vente ?'
  });
  phraseFragments.rw.push(
    ['Record this expense?\n','Andika aya mafaranga yakoreshejwe?\n'],
    ['Add this customer?\n','Ongeraho uyu mukiriya?\n'],
    ['Could not load your data and no local copy is available yet: ','Ntibyashobotse gufungura amakuru yawe kandi nta kopi yabitswe kuri iki gikoresho iraboneka: '],
    ['Photo saved locally but failed to upload: ','Ifoto yabitswe kuri iki gikoresho ariko koherezwa kuri seriveri byanze: '],
    ['Cart quantity exceeds available stock for ','Umubare w’ibicuruzwa wahisemo urenze ibiri mu bubiko kuri '],
    [' added to cart.',' byongewe ku rutonde rw’igurisha.'],
    [' activities returned to the sync queue.',' ibikorwa byongeye gushyirwa ku rutonde rwo kohereza.'],
    ['Delete this expense?\nReason: ','Siba aya mafaranga yakoreshejwe?\nImpamvu: '],
    ['Delete this ordered purchase?\nReason: ','Siba ibyo wari watumije?\nImpamvu: '],
    ['Delete this cash movement?\nReason: ','Siba iki gikorwa cy’amafaranga?\nImpamvu: '],
    ['Delete this budget?\nReason: ','Siba iyi ngengo y’imari?\nImpamvu: '],
    ['Delete "','Siba "'],
    ['"? Past sales stay in your history, but you won\'t be able to sell it again.','"? Ibyagurishijwe mbere bizaguma mu mateka, ariko ntuzongera kugurisha iki gicuruzwa.'],
    ['Live barcode scanning isn\'t supported in this browser. Try Chrome or Edge, or type the barcode number in manually.','Gusikana kode y’ibicuruzwa ukoresheje kamera ntibishoboka muri iyi browser. Gerageza Chrome cyangwa Edge, cyangwa wandike kode y’igicuruzwa.'],
    ['Sale recorded, but accounting posting needs attention: ','Igurisha ryanditswe, ariko ibyanditswe mu ibaruramari bigomba kugenzurwa: ']
  );
  phraseFragments.fr.push(
    ['Record this expense?\n','Enregistrer cette dépense ?\n'],
    ['Add this customer?\n','Ajouter ce client ?\n'],
    ['Could not load your data and no local copy is available yet: ','Impossible de charger vos données et aucune copie locale n’est encore disponible : '],
    ['Photo saved locally but failed to upload: ','Photo enregistrée localement, mais échec du téléversement : '],
    ['Cart quantity exceeds available stock for ','La quantité demandée dépasse le stock disponible pour '],
    [' added to cart.',' ajouté au panier.'],
    [' activities returned to the sync queue.',' opérations ont été remises dans la file de synchronisation.'],
    ['Delete this expense?\nReason: ','Supprimer cette dépense ?\nMotif : '],
    ['Delete this ordered purchase?\nReason: ','Supprimer cet achat commandé ?\nMotif : '],
    ['Delete this cash movement?\nReason: ','Supprimer ce mouvement de trésorerie ?\nMotif : '],
    ['Delete this budget?\nReason: ','Supprimer ce budget ?\nMotif : '],
    ['Delete "','Supprimer "'],
    ['"? Past sales stay in your history, but you won\'t be able to sell it again.','" ? Les ventes passées resteront dans votre historique, mais vous ne pourrez plus vendre ce produit.'],
    ['Live barcode scanning isn\'t supported in this browser. Try Chrome or Edge, or type the barcode number in manually.','La lecture des codes-barres par caméra n’est pas prise en charge dans ce navigateur. Essayez Chrome ou Edge, ou saisissez le code manuellement.'],
    ['Sale recorded, but accounting posting needs attention: ','Vente enregistrée, mais l’écriture comptable doit être vérifiée : ']
  );
  Object.assign(dictionaries.rw,{
    'welcome back':'Murakaza neza',
    'sign in':'Injira','sign in to access your business workspace.':'Injira kugira ngo ukoreshe ibikorwa by’ubucuruzi bwawe.',
    'staff pin':'PIN y’umukozi','create account':'Fungura konti','email':'Imeyili','password':'Ijambo ry’ibanga',
    'your password':'Ijambo ry’ibanga ryawe','full name':'Amazina yose','your full name':'Amazina yawe yose','full name, phone or email':'Amazina yose, telefoni cyangwa imeyili','your full name, phone or email':'Amazina yawe yose, telefoni cyangwa imeyili','your name, phone or email':'Izina ryawe, telefoni cyangwa imeyili',
    'enter your pin':'Andika PIN yawe','at least 8 characters':'Nibura inyuguti cyangwa imibare 8','repeat your password':'Ongera wandike ijambo ry’ibanga',
    'email confirmation may be required before first sign-in. if the message does not arrive, check spam or resend it.':'Mbere yo kwinjira bwa mbere ushobora gusabwa kwemeza imeyili. Niba ubutumwa butagezeho, reba muri spam cyangwa wongere wohereze ubutumwa bwo kwemeza.',
    'enter the email on your account and we’ll send a secure recovery link.':'Andika imeyili iri kuri konti yawe, tukohereze umurongo utekanye wo kugarura konti.',
    'create a new password for your account.':'Shyiraho ijambo rishya ry’ibanga rya konti yawe.',
    'for security, sheri ceri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Mu rwego rwo kurinda konti yawe, Shericeri ntigaragaza imeyili ya konti muri browser. Banza urebe aho ubika amagambo y’ibanga cyangwa konti zabitswe muri browser. Niba utarayibona, saba kugarurirwa konti ukoresheje amakuru y’ubucuruzi bwawe.',
    'for security, shericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Mu rwego rwo kurinda konti yawe, Shericeri ntigaragaza imeyili ya konti muri browser. Banza urebe aho ubika amagambo y’ibanga cyangwa konti zabitswe muri browser. Niba utarayibona, saba kugarurirwa konti ukoresheje amakuru y’ubucuruzi bwawe.',
    'support can verify the request against your business record. this form does not reveal the stored account email.':'Ubufasha buzagenzura ubusabe bukoresheje amakuru y’ubucuruzi bwawe. Iyi fomu ntigaragaza imeyili iri kuri konti.',
    'tin':'TIN','(optional)':'(si ngombwa)','shericeri id':'Nomero ya Shericeri',
    'your registered business name':'Izina ry’ubucuruzi wandikishije','tin if you registered one':'TIN niba warayisabye','if you know it':'Niba uyizi',
    'phone or alternate email where support can reach you':'Telefoni cyangwa indi imeyili ubufasha bwakugeraho',
    'accounting & financial intelligence':'Ibaruramari n’isesengura ry’imari','forecast & decision intelligence':'Iteganyagihe n’ifashabumenyi mu gufata ibyemezo',
    'management reports':'Raporo z’ubuyobozi','revenue by category':'Amafaranga yinjiye hakurikijwe ibyiciro',
    'stock movement report':'Raporo y’imigendekere y’ibicuruzwa mu bubiko',
    'opening and closing quantities, receipts, sales, returns, void reversals, adjustments and write-offs.':'Umubare w’ibicuruzwa byari mu bubiko mbere na nyuma, ibyinjijwe, ibyagurishijwe, ibyagaruwe, ibyahagaritswe n’ivugururwa ry’ububiko.',
    'load movement report':'Fungura raporo y’imigendekere y’ububiko','movement type':'Ubwoko bw’igikorwa','customer return (stock in)':'Ibyagaruwe n’umukiriya (byinjira mu bubiko)',
    'supplier return (stock out)':'Ibyasubijwe ku mugetura (bisohoka mu bubiko)','write-off / damaged stock':'Ibicuruzwa byangiritse cyangwa byakuwe mu bubiko',
    'manual adjustment':'Guhindura umubare w’ububiko n’intoki','adjustment direction':'Icyerekezo cy’ihinduka','decrease stock':'Gabanya ibiri mu bubiko','increase stock':'Ongera ibiri mu bubiko',
    'explain the return, damage or stock count difference':'Sobanura ibyagaruwe, ibyangiritse cyangwa itandukaniro ry’umubare w’ibibaruwe',
    'record movement':'Andika igikorwa cy’ububiko','upload photo':'Ohereza ifoto','attach a photo':'Ongeraho ifoto',
    'added to sales favorites.':'Byashyizwe mu byo ukunda kugurisha.','removed from sales favorites.':'Byakuwe mu byo ukunda kugurisha.',
    'device session revoked. its next server request will be denied.':'Uburenganzira bw’iki gikoresho bwahagaritswe. Kizangirwa uburenganzira igihe kizongera gusaba seriveri.',
    'the device session could not be revoked.':'Ntibyashobotse guhagarika uburenganzira bw’iki gikoresho.',
    'no staff device sessions have been registered yet.':'Nta gikoresho cy’umukozi kirandikwa kugeza ubu.',
    'top restock priority:':'Ibyo ugomba kongera mu bubiko mbere ni:',
    'restock priority:':'Ibyo ugomba kongera mu bubiko ni:',
    'inventory is above the current reorder thresholds.':'Ibicuruzwa biri mu bubiko birenze umubare wagenwe wo kongera ibicuruzwa.',
    'stock levels look healthy — nothing urgent to restock.':'Ibicuruzwa biri mu bubiko birahagije; nta bikenewe kongerwamo byihutirwa.',
    'pending activities':'Ibikorwa bitegereje koherezwa','waiting to sync':'Bitegereje koherezwa','needs attention':'Bisaba kugenzurwa',
    'everything is synchronized.':'Amakuru yose yoherejwe neza.','waiting for retry':'Bitegereje kongera kugerageza'
  });
  Object.assign(dictionaries.fr,{
    'welcome back':'Bon retour',
    'sign in':'Se connecter','sign in to access your business workspace.':'Connectez-vous pour accéder à votre espace commercial.',
    'staff pin':'Code PIN du personnel','create account':'Créer un compte','email':'E-mail','password':'Mot de passe',
    'your password':'Votre mot de passe','full name':'Nom complet','your full name':'Votre nom complet','full name, phone or email':'Nom complet, téléphone ou e-mail','your full name, phone or email':'Votre nom complet, téléphone ou adresse e-mail','your name, phone or email':'Votre nom, téléphone ou adresse e-mail',
    'enter your pin':'Saisissez votre code PIN','at least 8 characters':'Au moins 8 caractères','repeat your password':'Confirmez votre mot de passe',
    'email confirmation may be required before first sign-in. if the message does not arrive, check spam or resend it.':'Une confirmation de l’e-mail peut être nécessaire avant la première connexion. Si le message n’arrive pas, vérifiez les courriers indésirables ou renvoyez-le.',
    'enter the email on your account and we’ll send a secure recovery link.':'Saisissez l’adresse e-mail de votre compte et nous vous enverrons un lien sécurisé de récupération.',
    'create a new password for your account.':'Créez un nouveau mot de passe pour votre compte.',
    'for security, sheri ceri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Pour votre sécurité, Shericeri n’affiche pas l’adresse e-mail du compte dans le navigateur. Vérifiez d’abord votre gestionnaire de mots de passe ou les comptes enregistrés dans le navigateur. Si vous ne la retrouvez pas, demandez une récupération avec les informations de votre commerce.',
    'for security, shericeri will not reveal an account email in the browser. first check your password manager or saved browser accounts. if you still cannot identify it, submit a recovery request using your business details.':'Pour votre sécurité, Shericeri n’affiche pas l’adresse e-mail du compte dans le navigateur. Vérifiez d’abord votre gestionnaire de mots de passe ou les comptes enregistrés dans le navigateur. Si vous ne la retrouvez pas, demandez une récupération avec les informations de votre commerce.',
    'support can verify the request against your business record. this form does not reveal the stored account email.':'Le support vérifiera votre demande à partir des informations de votre commerce. Ce formulaire ne révèle pas l’adresse e-mail enregistrée sur le compte.',
    'tin':'NIF','(optional)':'(facultatif)','shericeri id':'Identifiant Shericeri',
    'your registered business name':'Nom commercial enregistré','tin if you registered one':'NIF, si votre commerce en possède un','if you know it':'Si vous le connaissez',
    'phone or alternate email where support can reach you':'Téléphone ou autre adresse e-mail permettant au support de vous joindre',
    'accounting & financial intelligence':'Comptabilité et analyse financière','forecast & decision intelligence':'Prévisions et aide à la décision',
    'management reports':'Rapports de gestion','revenue by category':'Chiffre d’affaires par catégorie',
    'stock movement report':'Rapport des mouvements de stock',
    'opening and closing quantities, receipts, sales, returns, void reversals, adjustments and write-offs.':'Quantités initiales et finales, réceptions, ventes, retours, annulations, ajustements et sorties de stock.',
    'load movement report':'Charger le rapport des mouvements','movement type':'Type de mouvement','customer return (stock in)':'Retour client (entrée en stock)',
    'supplier return (stock out)':'Retour fournisseur (sortie de stock)','write-off / damaged stock':'Mise au rebut / stock endommagé',
    'manual adjustment':'Ajustement manuel','adjustment direction':'Sens de l’ajustement','decrease stock':'Diminuer le stock','increase stock':'Augmenter le stock',
    'explain the return, damage or stock count difference':'Expliquez le retour, le dommage ou l’écart d’inventaire',
    'record movement':'Enregistrer le mouvement','upload photo':'Téléverser une photo','attach a photo':'Joindre une photo',
    'added to sales favorites.':'Ajouté aux favoris de vente.','removed from sales favorites.':'Retiré des favoris de vente.',
    'device session revoked. its next server request will be denied.':'La session de cet appareil a été révoquée. Sa prochaine requête au serveur sera refusée.',
    'the device session could not be revoked.':'Impossible de révoquer la session de cet appareil.',
    'no staff device sessions have been registered yet.':'Aucune session d’appareil du personnel n’a encore été enregistrée.',
    'top restock priority:':'Priorité de réapprovisionnement :','restock priority:':'Priorités de réapprovisionnement :',
    'inventory is above the current reorder thresholds.':'Le stock dépasse les seuils de réapprovisionnement définis.',
    'stock levels look healthy — nothing urgent to restock.':'Le niveau de stock est suffisant ; aucun réapprovisionnement urgent.',
    'pending activities':'Opérations en attente de synchronisation','waiting to sync':'En attente de synchronisation','needs attention':'À vérifier',
    'everything is synchronized.':'Toutes les données sont synchronisées.','waiting for retry':'Nouvelle tentative en attente'
  });
  Object.assign(dictionaries.rw,{
    "security check could not be loaded. please check your connection and try again.":"Igenzura ry’umutekano ntiryafungutse. Reba murandasi yawe wongere ugerageze.",
    "security check is unavailable right now. please try again.":"Igenzura ry’umutekano ntiriboneka ubu. Ongera ugerageze.",
    "security check timed out. please try again.":"Igenzura ry’umutekano ryarengeje igihe. Ongera ugerageze.",
    "security check could not be completed. refresh and try again.":"Igenzura ry’umutekano ntiryabashije kurangira. Fungura paji bundi bushya wongere ugerageze.",
    "security check could not be loaded. please refresh and try again.":"Igenzura ry’umutekano ntiryafungutse. Ongera ufungure paji ugerageze nanone.",
    "please wait for the current security check to finish.":"Tegereza ko igenzura ry’umutekano rirangira.",
    "enter your email, password and password confirmation.":"Andika imeyili yawe, ijambo ry’ibanga, wongere uryemeze.",
    "use a password with at least 8 characters.":"Koresha ijambo ry’ibanga rifite nibura inyuguti cyangwa imibare 8.",
    "passwords do not match.":"Amagambo y’ibanga ntiyahuye.",
    "creating an account requires internet. after first sign-in, your business workspace can continue offline.":"Gufungura konti bisaba murandasi. Umaze kwinjira bwa mbere, ushobora gukomeza gukoresha ibikorwa by’ubucuruzi udafite murandasi.",
    "creating account…":"Turimo gufungura konti…",
    "security verification required…":"Turimo kugenzura umutekano…",
    "account created. let’s set up your business…":"Konti yafunguwe. Reka dutegure amakuru y’ubucuruzi bwawe…",
    "account created. check your email and confirm it before signing in. if it does not arrive, check spam and resend the confirmation.":"Konti yafunguwe. Reba imeyili yawe uyemeze mbere yo kwinjira. Niba ubutumwa butagezeho, reba muri spam wongere wohereze ubutumwa bwo kwemeza.",
    "enter the email you used to create the account.":"Andika imeyili wakoresheje ufungura konti.",
    "resending the confirmation email requires internet.":"Kongera kohereza ubutumwa bwo kwemeza imeyili bisaba murandasi.",
    "complete the security check…":"Banza urangize igenzura ry’umutekano…",
    "confirmation email sent again. check your inbox and spam.":"Ubutumwa bwo kwemeza imeyili bwoherejwe nanone. Reba muri inbox na spam.",
    "enter your email and password.":"Andika imeyili yawe n’ijambo ry’ibanga.",
    "you are offline. reconnect to sign in, or use an already active saved session.":"Nta murandasi ufite. Ongera uhuze na murandasi kugira ngo winjire, cyangwa ukoreshe konti wari waramaze gufungura kuri iki gikoresho.",
    "signing in…":"Turimo kukwinjiza…","signed in. loading your business…":"Winjiye neza. Turimo gufungura amakuru y’ubucuruzi bwawe…",
    "authentication completed. loading your business…":"Kwinjira byagenze neza. Turimo gufungura ubucuruzi bwawe…",
    "social sign-in requires internet.":"Kwinjira ukoresheje indi konti bisaba murandasi.",
    "unsupported social sign-in provider.":"Uburyo bwo kwinjira ukoresheje indi konti ntibushyigikiwe.",
    "enter the email on your account.":"Andika imeyili iri kuri konti yawe.",
    "password recovery requires internet.":"Kugarura konti ukoresheje ijambo ry’ibanga bisaba murandasi.",
    "sending recovery link…":"Turimo kohereza umurongo wo kugarura konti…",
    "recovery link sent if an account uses that email. open the newest email only; older recovery links can expire after a new request.":"Niba iyo imeyili iri kuri konti, twohereje umurongo wo kuyigarura. Fungura ubutumwa buheruka gusa; imiyoboro ishaje ishobora kurangira igihe usabye indi.",
    "password updated. signing you in…":"Ijambo ry’ibanga ryahinduwe. Turimo kukwinjiza…",
    "business name, country and a reachable contact are required for recovery.":"Kugarura konti bisaba izina ry’ubucuruzi, igihugu na telefoni cyangwa imeyili ushobora kubonekaho.",
    "recovery requests require internet.":"Gusaba kugarura konti bisaba murandasi.",
    "submitting recovery request…":"Turimo kohereza ubusabe bwo kugarura konti…",
    "recovery request submitted. support can verify your business details and contact you using the contact information you provided. shericeri will not reveal the stored account email in the browser.":"Ubusabe bwo kugarura konti bwoherejwe. Abashinzwe ubufasha bazagenzura amakuru y’ubucuruzi bwawe bakugereho bakoresheje telefoni cyangwa imeyili watanze. Shericeri ntigaragaza imeyili iri kuri konti muri browser.",
    "could not submit the recovery request right now. please try again when online.":"Ubusabe bwo kugarura konti ntibwoherejwe. Ongera ugerageze igihe ufite murandasi.",
    "you do not have permission to record sales.":"Ntabwo wemerewe kwandika ibyagurishijwe.",
    "check each product, quantity and selling price.":"Ongera ugenzure igicuruzwa, umubare wacyo n’igiciro cyo kugurisha.",
    "confirm sale?":"Uremeza ko ugurisha?",
    "this sale is linked to an accounting invoice. void or credit the invoice and process any payment refund first.":"Iri gurisha rifitanye isano na fagitire yo mu ibaruramari. Banza uhagarike cyangwa uhindure iyo fagitire, unakore uburyo bwo gusubiza amafaranga yishyuwe.",
    "record this expense?":"Uremeza ko wandika aya mafaranga yakoreshejwe?",
    "add this customer?":"Uremeza ko wongera uyu mukiriya?",
    "a clear reason is required.":"Ugomba kwandika impamvu isobanutse.",
    "enter your business id, name, phone or email, and a 6–8 digit pin.":"Andika nimero y’ubucuruzi, izina, telefoni cyangwa imeyili, na PIN y’imibare 6 kugeza kuri 8.",
    "verifying team access…":"Turimo kugenzura uburenganzira bw’umukozi…",
    "signed in. loading your workspace…":"Winjiye neza. Turimo gufungura aho ukorera…",
    "authentication service is still loading. please wait a few seconds and refresh once.":"Serivisi yo kwinjira iracyafunguka. Tegereza amasegonda make wongere ufungure paji rimwe.",
    "enter your new password.":"Andika ijambo rishya ry’ibanga.",
    "excel export library did not load.":"Igikoresho cyo kohereza dosiye ya Excel nticyafungutse.",
    "pdf export library did not load.":"Igikoresho cyo kohereza dosiye ya PDF nticyafungutse."
  });
  Object.assign(dictionaries.fr,{
    "security check could not be loaded. please check your connection and try again.":"La vérification de sécurité n’a pas pu être chargée. Vérifiez votre connexion et réessayez.",
    "security check is unavailable right now. please try again.":"La vérification de sécurité est momentanément indisponible. Réessayez.",
    "security check timed out. please try again.":"La vérification de sécurité a expiré. Réessayez.",
    "security check could not be completed. refresh and try again.":"La vérification de sécurité n’a pas abouti. Actualisez la page et réessayez.",
    "security check could not be loaded. please refresh and try again.":"La vérification de sécurité n’a pas pu être chargée. Actualisez la page et réessayez.",
    "please wait for the current security check to finish.":"Veuillez attendre la fin de la vérification de sécurité.",
    "enter your email, password and password confirmation.":"Saisissez votre adresse e-mail, votre mot de passe et sa confirmation.",
    "use a password with at least 8 characters.":"Utilisez un mot de passe d’au moins 8 caractères.",
    "passwords do not match.":"Les mots de passe ne correspondent pas.",
    "creating an account requires internet. after first sign-in, your business workspace can continue offline.":"La création d’un compte nécessite une connexion Internet. Après la première connexion, vous pourrez continuer à utiliser votre espace commercial hors ligne.",
    "creating account…":"Création du compte…",
    "security verification required…":"Vérification de sécurité requise…",
    "account created. let’s set up your business…":"Compte créé. Configurons votre commerce…",
    "account created. check your email and confirm it before signing in. if it does not arrive, check spam and resend the confirmation.":"Compte créé. Consultez votre e-mail et confirmez-le avant de vous connecter. Si le message n’arrive pas, vérifiez les courriers indésirables et renvoyez la confirmation.",
    "enter the email you used to create the account.":"Saisissez l’adresse e-mail utilisée pour créer le compte.",
    "resending the confirmation email requires internet.":"Le renvoi de l’e-mail de confirmation nécessite une connexion Internet.",
    "complete the security check…":"Terminez la vérification de sécurité…",
    "confirmation email sent again. check your inbox and spam.":"L’e-mail de confirmation a été renvoyé. Vérifiez votre boîte de réception et les courriers indésirables.",
    "enter your email and password.":"Saisissez votre adresse e-mail et votre mot de passe.",
    "you are offline. reconnect to sign in, or use an already active saved session.":"Vous êtes hors ligne. Reconnectez-vous à Internet pour vous connecter, ou utilisez une session déjà active sur cet appareil.",
    "signing in…":"Connexion en cours…","signed in. loading your business…":"Connexion réussie. Chargement de votre commerce…",
    "authentication completed. loading your business…":"Authentification réussie. Chargement de votre commerce…",
    "social sign-in requires internet.":"La connexion via un autre compte nécessite Internet.",
    "unsupported social sign-in provider.":"Ce fournisseur de connexion externe n’est pas pris en charge.",
    "enter the email on your account.":"Saisissez l’adresse e-mail associée à votre compte.",
    "password recovery requires internet.":"La récupération du mot de passe nécessite Internet.",
    "sending recovery link…":"Envoi du lien de récupération…",
    "recovery link sent if an account uses that email. open the newest email only; older recovery links can expire after a new request.":"Un lien a été envoyé si cette adresse est associée à un compte. Ouvrez uniquement le dernier e-mail reçu ; les anciens liens peuvent expirer après une nouvelle demande.",
    "password updated. signing you in…":"Mot de passe mis à jour. Connexion en cours…",
    "business name, country and a reachable contact are required for recovery.":"La récupération nécessite le nom du commerce, le pays et un moyen de contact valide.",
    "recovery requests require internet.":"Les demandes de récupération nécessitent Internet.",
    "submitting recovery request…":"Envoi de la demande de récupération…",
    "recovery request submitted. support can verify your business details and contact you using the contact information you provided. shericeri will not reveal the stored account email in the browser.":"Demande de récupération envoyée. Le support vérifiera les informations de votre commerce et vous contactera à l’aide des coordonnées fournies. Shericeri n’affichera pas l’adresse e-mail enregistrée dans le navigateur.",
    "could not submit the recovery request right now. please try again when online.":"Impossible d’envoyer la demande de récupération pour le moment. Réessayez lorsque vous serez connecté.",
    "you do not have permission to record sales.":"Vous n’êtes pas autorisé à enregistrer des ventes.",
    "check each product, quantity and selling price.":"Vérifiez chaque produit, la quantité et le prix de vente.",
    "confirm sale?":"Confirmer la vente ?",
    "this sale is linked to an accounting invoice. void or credit the invoice and process any payment refund first.":"Cette vente est liée à une facture comptable. Annulez ou établissez un avoir sur la facture et traitez d’abord tout remboursement de paiement.",
    "record this expense?":"Confirmer l’enregistrement de cette dépense ?",
    "add this customer?":"Ajouter ce client ?",
    "a clear reason is required.":"Un motif clair est obligatoire.",
    "enter your business id, name, phone or email, and a 6–8 digit pin.":"Saisissez l’identifiant du commerce, le nom, le téléphone ou l’e-mail, ainsi qu’un code PIN de 6 à 8 chiffres.",
    "verifying team access…":"Vérification des accès du personnel…",
    "signed in. loading your workspace…":"Connexion réussie. Chargement de votre espace…",
    "authentication service is still loading. please wait a few seconds and refresh once.":"Le service d’authentification est encore en cours de chargement. Patientez quelques secondes puis actualisez une fois.",
    "enter your new password.":"Saisissez votre nouveau mot de passe.",
    "excel export library did not load.":"La bibliothèque d’export Excel n’a pas pu être chargée.",
    "pdf export library did not load.":"La bibliothèque d’export PDF n’a pas pu être chargée."
  });
  const originals=new WeakMap();
  Object.assign(dictionaries.rw,{
    'forgot your pin? ask your owner, admin or an authorized manager to reset it securely. do not share your pin with anyone.':'Wibagiwe PIN? Saba nyiri ubucuruzi, ushinzwe ubuyobozi cyangwa umuyobozi ubifitiye uburenganzira kuyigusubiriramo. Ntugire uwo uha PIN yawe.',
    'staff pin reset successfully.':'PIN y’umukozi yasubiwemo neza.','resetting staff pin securely…':'PIN y’umukozi irimo gusubirwamo mu buryo bwizewe…',
    'the new pin must contain 6 to 8 digits.':'PIN nshya igomba kuba igizwe n’imibare 6 kugeza kuri 8.',
    'stock movement report':'Raporo y’ihinduka ry’ububiko','period':'Igihe','today (daily)':'Uyu munsi','this month':'Uku kwezi','custom date range':'Igihe wahisemo','from date':'Itariki yo gutangiriraho','to date':'Itariki yo kurangiriraho','all products':'Ibicuruzwa byose','movement direction':'Icyerekezo cy’ihinduka','all movements':'Ihinduka ryose','stock in only':'Ibyinjiye mu bubiko gusa','stock out only':'Ibyasohotse mu bubiko gusa','load movement report':'Erekana raporo y’ububiko','opening':'Ububiko bw’ibanze','stock in':'Ibyinjiye','stock out':'Ibyasohotse','closing':'Ububiko busigaye','movement details':'Ibisobanuro by’ihinduka','no movements match the selected direction in this period.':'Nta gihinduka gihuye n’icyerekezo wahisemo muri iki gihe.','the end date cannot be earlier than the start date.':'Itariki isoza ntishobora kubanziriza itariki itangiriraho.',
    'attach image':'Ongeraho ifoto','attach file':'Ongeraho dosiye','send':'Ohereza','remove file':'Kuraho dosiye','please analyze the attached file.':'Sobanura dosiye nometseho.','could not read that file.':'Ntibyashobotse gusoma iyo dosiye.','no readable text was found in this file.':'Nta nyandiko isomeka yabonetse muri iyi dosiye.','supported files: pdf, word docx, excel xls/xlsx, csv, txt, markdown and json.':'Dosiye zemerewe: PDF, Word DOCX, Excel XLS/XLSX, CSV, TXT, Markdown na JSON.',
    'inventory':'Ububiko','sales':'Ibyagurishijwe','expenses':'Amafaranga yakoreshejwe','customers':'Abakiriya','suppliers':'Abagemura','reports':'Raporo','income statement':'Raporo y’inyungu n’igihombo','balance sheet':'Imbonerahamwe y’umutungo n’imyenda','cash flow':'Imigendekere y’amafaranga'
  });
  Object.assign(dictionaries.fr,{
    'stock movement report':'Rapport des mouvements de stock','period':'Période','today (daily)':'Aujourd’hui (journalier)','this month':'Ce mois-ci','custom date range':'Période personnalisée','from date':'Date de début','to date':'Date de fin','all products':'Tous les produits','movement direction':'Sens du mouvement','all movements':'Tous les mouvements','stock in only':'Entrées de stock uniquement','stock out only':'Sorties de stock uniquement','load movement report':'Afficher le rapport de stock','opening':'Stock initial','stock in':'Entrées','stock out':'Sorties','closing':'Stock final','movement details':'Détails des mouvements','no movements match the selected direction in this period.':'Aucun mouvement ne correspond au sens sélectionné pour cette période.','the end date cannot be earlier than the start date.':'La date de fin ne peut pas être antérieure à la date de début.',
    'attach image':'Joindre une image','attach file':'Joindre un fichier','send':'Envoyer','remove file':'Supprimer le fichier','please analyze the attached file.':'Veuillez analyser le fichier joint.','could not read that file.':'Impossible de lire ce fichier.','no readable text was found in this file.':'Aucun texte lisible n’a été trouvé dans ce fichier.','supported files: pdf, word docx, excel xls/xlsx, csv, txt, markdown and json.':'Fichiers acceptés : PDF, Word DOCX, Excel XLS/XLSX, CSV, TXT, Markdown et JSON.',
    'inventory':'Stock','sales':'Ventes','expenses':'Dépenses','customers':'Clients','suppliers':'Fournisseurs','reports':'Rapports','income statement':'Compte de résultat','balance sheet':'Bilan','cash flow':'Flux de trésorerie'
  });
  Object.assign(dictionaries.rw,{
    "optional — track individual customers when it's useful. most sales can stay anonymous.":"Ntibitegetswe — kurikirana abakiriya gusa igihe bibaye ngombwa. Ibyinshi mu byagurishijwe bishobora kuguma bitanditseho umukiriya.",
    "hello! i'm your business advisor. ask me:":"Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza icyo ushaka kumenya:",
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":"Sherry-Cherry ndi hano kugufasha — imari, ibaruramari, gusesengura ubucuruzi, n’urwenya ruto rimwe na rimwe. Kanda mikoro tuganire.",
    "ai business os (aibos) • supabase + groq backend • not a financial or lending decision engine.":"AIBOSX • Supabase na Groq • Si porogaramu ifata ibyemezo by’imari cyangwa inguzanyo."
  });
  Object.assign(dictionaries.fr,{
    "optional — track individual customers when it's useful. most sales can stay anonymous.":"Facultatif — suivez les clients uniquement lorsque c’est utile. La plupart des ventes peuvent rester anonymes.",
    "hello! i'm your business advisor. ask me:":"Bonjour ! Je suis votre conseiller en affaires. Posez-moi vos questions :",
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":"Sherry-Cherry à votre service — finances, comptabilité, analyse commerciale et parfois une petite blague. Appuyez sur le micro pour discuter.",
    "ai business os (aibos) • supabase + groq backend • not a financial or lending decision engine.":"AIBOSX • Supabase et Groq • Cet outil ne prend pas de décisions financières ou de crédit."
  });
  Object.assign(dictionaries.rw,{
    'bill':'Fagitire','supplier':'Utanga ibicuruzwa','description':'Ibisobanuro','bill type':'Ubwoko bwa fagitire','total':'Igiteranyo','paid':'Yishyuwe','user':'Ukoresha sisitemu','status':'Imiterere','no bills yet.':'Nta mafagitire arahari.',
    'inventory':'Ububiko','operating expense':'Ikiguzi cy’imikorere','service':'Serivisi','other purchase':'Ikindi cyaguzwe',
    'bill number':'Nimero ya fagitire','issue date':'Itariki ya fagitire','due date':'Itariki ntarengwa','unit cost':'Igiciro kuri kimwe','discount':'Igabanyirizwa','line total':'Igiteranyo cy’umurongo','subtotal':'Igiteranyo mbere y’imisoro','tax':'Umusoro','payment summary':'Incamake y’ubwishyu','outstanding':'Asigaye kwishyurwa','notes':'Icyitonderwa','supplier bill':'Inyemezabuguzi y’utanga ibicuruzwa'
  });
  Object.assign(dictionaries.fr,{
    'bill':'Facture','supplier':'Fournisseur','description':'Description','bill type':'Type de facture','total':'Total','paid':'Payé','user':'Utilisateur','status':'Statut','no bills yet.':'Aucune facture fournisseur pour le moment.',
    'inventory':'Stock','operating expense':'Charge d’exploitation','service':'Service','other purchase':'Autre achat',
    'bill number':'Numéro de facture','issue date':'Date de facture','due date':'Date d’échéance','unit cost':'Coût unitaire','discount':'Remise','line total':'Total de ligne','subtotal':'Sous-total','tax':'Taxe','payment summary':'Résumé du paiement','outstanding':'Solde dû','notes':'Notes','supplier bill':'Facture fournisseur'
  });
  const localeBundleStatus={en:{complete:true,version:'1'},rw:{complete:false,reason:'Full application and Shericeri translation audit is not complete'},fr:{complete:false,reason:'Full application and Shericeri translation audit is not complete'},sw:{complete:false,reason:'Kiswahili application and voice release gates are pending'}};
  let supported=Object.keys(localeBundleStatus).filter(code=>localeBundleStatus[code].complete);
  let current='en';
  // QA-only aggregate coverage counters; retain counts, never merchant text.
  const coverageSeen={rw:new Set(),fr:new Set(),sw:new Set()};
  const coverageMissing={rw:new Set(),fr:new Set(),sw:new Set()};
  const coveragePrefixHits={rw:new Set(),fr:new Set(),sw:new Set()};
  const coverageUnknown={rw:new Set(),fr:new Set(),sw:new Set()};
  let requiredLocaleKeys=new Set();

  const AIBOS_LOCALE_RELEASE_VERSION='14.5.0-rc.6';
  const AIBOS_LOCALE_REQUIRED_KEY_COUNT=1389;
  const AIBOS_LOCALE_CODES=['rw','fr','sw'];
  const AIBOS_LOCALE_CACHE_DB='aibos_locale_cache_v1';
  function isIsolatedLocaleReviewPreview(){
    const host=String(location.hostname||'').toLowerCase(),path=String(location.pathname||'');
    const previewHost=/^deploy-preview-\d+--/.test(host)||
      (host==='jadookay.github.io'&&(path==='/ai-merchant-os/'||path.startsWith('/ai-merchant-os/preview-live/')))||
      ((host==='localhost'||host==='127.0.0.1')&&path.includes('/preview-live/'));
    // Android APKs are isolated preview builds. Only the trusted local APK
    // origin may review draft language packs; ordinary production web origins
    // remain subject to the approved-release gate.
    const nativeBridge=window.AIBOSX_NATIVE;
    // WebView Java bridges can be exposed a fraction later than the first
    // document script on some Android builds. The document/print methods are
    // injected only by this APK and the appassets origin is the bundled shell.
    // Accept either the explicit preview flag or the paired native bridge
    // capabilities, while never enabling draft packs on a normal web origin.
    let nativePreview=false;
    if(host==='appassets.androidplatform.net'&&path.startsWith('/assets/preview-live/')){
      try{
        nativePreview=typeof nativeBridge?.isPreviewBuild==='function'&&nativeBridge.isPreviewBuild()===true;
        if(!nativePreview)nativePreview=typeof nativeBridge?.saveFile==='function'&&typeof nativeBridge?.printHtml==='function';
      }catch(error){console.warn('[AIBOS locale] native preview gate probe failed',error)}
    }
    return (previewHost&&new URLSearchParams(location.search).get('aibos_locale_review')==='1')||nativePreview;
  }
  function idbRequestResult(request){
    return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Locale cache request failed.'));});
  }
  function idbTransactionDone(transaction){
    return new Promise((resolve,reject)=>{transaction.oncomplete=()=>resolve(true);transaction.onerror=()=>reject(transaction.error||new Error('Locale cache transaction failed.'));transaction.onabort=()=>reject(transaction.error||new Error('Locale cache transaction was aborted.'));});
  }
  function openLocaleCacheDb(){
    if(!window.indexedDB)return Promise.reject(new Error('Offline language-pack storage is unavailable.'));
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(AIBOS_LOCALE_CACHE_DB,1);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('packs'))db.createObjectStore('packs');if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta');};
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('Could not open the offline language-pack cache.'));
      request.onblocked=()=>reject(new Error('The offline language-pack cache is busy. Close other AIBOSX tabs and retry.'));
    });
  }
  function validateLocalePackSet(manifest,packs,options={}){
    const draftReview=options.allowDraftReview===true&&manifest?.previewReview?.enabled===true&&manifest.previewReview.scope==='all-environments'&&manifest.previewReview.allowDraftPacks===true;
    const approvedRelease=manifest?.status==='approved'&&manifest?.complete===true;
    if(!manifest||manifest.version!==AIBOS_LOCALE_RELEASE_VERSION||manifest.inventoryVersion!=='V14.5.0-rc.6')throw new Error('Language-pack version does not match this application build.');
    if(!approvedRelease&&!draftReview)throw new Error('The complete language-pack release has not been approved.');
    if(!Array.isArray(manifest.requiredLocales)||AIBOS_LOCALE_CODES.some(code=>!manifest.requiredLocales.includes(code)))throw new Error('The language-pack manifest is incomplete.');
    let referenceKeys=null;
    for(const locale of AIBOS_LOCALE_CODES){
      const pack=packs[locale],approvedPack=pack?.status==='approved'&&pack?.complete===true;
      const draftPack=draftReview&&pack?.status==='draft'&&pack?.complete===false;
      if(!pack||pack.schemaVersion!==1||pack.locale!==locale||pack.version!==manifest.version||pack.inventoryVersion!==manifest.inventoryVersion||(!approvedPack&&!draftPack))throw new Error('The '+locale+' language pack is incomplete or incompatible.');
      if(approvedPack&&(pack.humanReview?.status!=='approved'||pack.voiceReview?.status!=='approved'))throw new Error('The '+locale+' language pack has not passed language and voice review.');
      const entries=pack.translations||{},keys=Object.keys(entries).sort();
      if(keys.length!==AIBOS_LOCALE_REQUIRED_KEY_COUNT||keys.length!==Number(manifest.requiredKeyCount)||keys.some(key=>typeof entries[key]!=='string'||!entries[key].trim()))throw new Error('The '+locale+' language pack has missing or empty translations.');
      if(referenceKeys&&keys.join('\n')!==referenceKeys.join('\n'))throw new Error('The four-language release has inconsistent translation keys.');
      referenceKeys=keys;
    }
    return true;
  }
  async function readCachedLocaleBundle(){
    const db=await openLocaleCacheDb(),tx=db.transaction(['packs','meta'],'readonly'),done=idbTransactionDone(tx);
    try{
      const meta=tx.objectStore('meta'),manifest=await idbRequestResult(meta.get('active-manifest'));
      if(!manifest){await done;return null;}
      const store=tx.objectStore('packs');
      const requests=AIBOS_LOCALE_CODES.map(locale=>idbRequestResult(store.get(locale+'@'+manifest.version)));
      const values=await Promise.all(requests),packs={};
      AIBOS_LOCALE_CODES.forEach((locale,index)=>{packs[locale]=values[index]});
      await done;
      if(AIBOS_LOCALE_CODES.some(locale=>!packs[locale]))return null;
      return{manifest,packs};
    }finally{db.close();}
  }
  async function writeLocaleBundleAtomic(manifest,packs){
    const db=await openLocaleCacheDb();
    try{
      const tx=db.transaction(['packs','meta'],'readwrite'),done=idbTransactionDone(tx);
      const meta=tx.objectStore('meta'),store=tx.objectStore('packs');
      // Preserve the previous active manifest pointer in the same transaction.
      // If any pack write or pointer update fails, IndexedDB aborts the entire set.
      const priorRequest=meta.get('active-manifest');
      priorRequest.onsuccess=()=>{
        if(priorRequest.result)meta.put(priorRequest.result,'previous-manifest');
        else meta.delete('previous-manifest');
        for(const locale of AIBOS_LOCALE_CODES)store.put(packs[locale],locale+'@'+manifest.version);
        meta.put(manifest,'active-manifest');
      };
      priorRequest.onerror=()=>{try{tx.abort()}catch(_){}};
      await done;
    }finally{db.close();}
  }
  async function rollbackLocaleBundleAtomic(){
    const db=await openLocaleCacheDb();
    try{
      const tx=db.transaction(['meta'],'readwrite'),done=idbTransactionDone(tx),meta=tx.objectStore('meta');
      const prior=meta.get('previous-manifest');
      prior.onsuccess=()=>{
        if(prior.result)meta.put(prior.result,'active-manifest');
        else meta.delete('active-manifest');
        meta.delete('previous-manifest');
      };
      prior.onerror=()=>{try{tx.abort()}catch(_){}};
      await done;
    }finally{db.close();}
  }
  function activateLocaleBundle(manifest,packs){
    const next={rw:{...dictionaries.rw,...packs.rw.translations},fr:{...dictionaries.fr,...packs.fr.translations},sw:{...dictionaries.sw,...(packs.sw?.translations||{})}};
    dictionaries.rw=next.rw;dictionaries.fr=next.fr;dictionaries.sw=next.sw;
    requiredLocaleKeys=new Set(Object.keys(packs.rw.translations||{}));
    const reviewOnly=manifest.status!=='approved'||manifest.complete!==true;
    for(const locale of AIBOS_LOCALE_CODES)localeBundleStatus[locale]={
      complete:!reviewOnly,reviewAvailable:reviewOnly,version:manifest.version,
      source:reviewOnly?'isolated-preview-draft-review':'validated-atomic-offline-cache'
    };
    supported=Object.keys(localeBundleStatus).filter(code=>localeBundleStatus[code].complete||localeBundleStatus[code].reviewAvailable);
    return true;
  }
  async function loadLocalePacks(){
    let manifest=null;
    try{
      const manifestUrl=new URL('../locales/manifest.v14.5.0-rc.6.json',document.baseURI);
      const response=await fetch(manifestUrl.href,{cache:'no-store'});
      if(!response.ok)throw new Error('Language-pack manifest request failed: '+response.status);
      manifest=await response.json();
      if(manifest.version!==AIBOS_LOCALE_RELEASE_VERSION)throw new Error('Language-pack manifest version mismatch.');
      const allowDraftReview=manifest.previewReview?.enabled===true&&manifest.previewReview.scope==='all-environments'&&manifest.previewReview.allowDraftPacks===true;
      if((manifest.status!=='approved'||manifest.complete!==true)&&!allowDraftReview){
        for(const locale of AIBOS_LOCALE_CODES)localeBundleStatus[locale]={complete:false,version:manifest.version,reason:'Language-pack release gates are still pending.'};
        supported=['en'];return false;
      }
      const loaded=await Promise.all(AIBOS_LOCALE_CODES.map(async locale=>{
        const filename=manifest.packFiles?.[locale];if(!filename)throw new Error('Missing '+locale+' pack path in manifest.');
        const url=new URL('../locales/'+filename,document.baseURI),res=await fetch(url.href,{cache:'no-store'});
        if(!res.ok)throw new Error(locale+' language-pack request failed: '+res.status);
        return[locale,await res.json()];
      }));
      const packs={};for(const [locale,pack] of loaded)packs[locale]=pack;
      validateLocalePackSet(manifest,packs,{allowDraftReview});
      await writeLocaleBundleAtomic(manifest,packs);
      try{return activateLocaleBundle(manifest,packs);}
      catch(activationError){await rollbackLocaleBundleAtomic();throw activationError;}
    }catch(networkError){
      console.error('[AIBOS locale] online pack load/validation failed',networkError);
      try{
        const cached=await readCachedLocaleBundle();
        if(cached&&cached.manifest.version===AIBOS_LOCALE_RELEASE_VERSION){
          const allowDraftReview=cached.manifest.previewReview?.enabled===true&&cached.manifest.previewReview.scope==='all-environments'&&cached.manifest.previewReview.allowDraftPacks===true;
          validateLocalePackSet(cached.manifest,cached.packs,{allowDraftReview});
          const activated=activateLocaleBundle(cached.manifest,cached.packs);
          console.info('[AIBOS locale] activated cached language packs',JSON.stringify({supported,version:cached.manifest.version,reviewOnly:cached.manifest.status!=='approved'}));
          return activated;
        }
      }catch(cacheError){console.error('[AIBOS locale] cached pack load/validation failed',cacheError)}
      // Keep every language selectable even if pack fetch/cache validation fails.
      // Built-in dictionaries remain available and untranslated strings safely
      // fall back to their English source until the full packs can be loaded.
      for(const locale of AIBOS_LOCALE_CODES)localeBundleStatus[locale]={complete:false,reviewAvailable:true,version:manifest?.version||null,reason:'Translation pack unavailable; built-in translations and English fallbacks remain active.'};
      supported=['en',...AIBOS_LOCALE_CODES];
      console.warn('[AIBOS locale] language packs unavailable; all selectors remain enabled with safe fallbacks',JSON.stringify({origin:location.origin,path:location.pathname,manifestVersion:manifest?.version||null}));
      return false;
    }
  }

  Object.assign(dictionaries.rw,{
    'pending activities on this device':'Ibikorwa bitegereje koherezwa kuri iki gikoresho',
    'waiting to sync':'Birategereje koherezwa','waiting for retry':'Birategereje kongera kugeragezwa',
    'needs attention':'Bisaba ko ubyitaho','inventory adjustment':'Guhindura ububiko',
    'sale invoice recorded':'Inyemezabuguzi y’igurisha yanditswe','sale recorded':'Igurisha ryanditswe',
    'sale voided':'Igurisha ryahagaritswe','product saved':'Igicuruzwa cyabitswe',
    'product deleted':'Igicuruzwa cyasibwe','expense recorded':'Ikiguzi cyanditswe',
    'expense deleted':'Ikiguzi cyasibwe','accounting entry':'Ibaruramari ryanditswe',
    'accounting record':'Iby’ibaruramari','shericeri memory':'Ibyibukwa na Shericeri',
    'business profile':'Umwirondoro w’ubucuruzi','purchase recorded':'Ibyaguzwe byanditswe',
    'cash movement':'Igikorwa cy’amafaranga','budget updated':'Ingengo y’imari yavuguruwe',
    'cost value':'Agaciro k’ibicuruzwa','quantity':'Umubare','adjustment':'Ihinduka',
    'debit':'Ibyishyuwe','everything is synchronized.':'Ibikorwa byose byahujwe.',
    'the server rejected this activity. review permissions or the reported data error.':'Seriveri yanze iki gikorwa. Reba uburenganzira cyangwa amakuru y’ikosa.',
    'a previous sync attempt failed; automatic retry is scheduled.':'Kugerageza guhuza byabanje byanze; kongera kugerageza birateganyijwe.',
    'saved on this device and waiting for the next sync attempt.':'Byabitswe kuri iki gikoresho kandi bitegereje kongera koherezwa.',
    'review and repair ledger':'Genzura kandi ukosore ibitabo by’ibaruramari',
    'repairing ledger…':'Birimo gukosora ibitabo by’ibaruramari…',
    'only an authorized finance manager or owner can repair the ledger.':'Gusa nyiri ubucuruzi cyangwa umuyobozi w’imari ubifitiye uburenganzira ni we ushobora gukosora ibitabo by’ibaruramari.',
    'refresh the server data before repairing the ledger.':'Banza uvugurure amakuru yo kuri seriveri mbere yo gukosora ibitabo by’ibaruramari.',
    'the ledger is already balanced.':'Ibitabo by’ibaruramari biraringanije.'

  });
  Object.assign(dictionaries.fr,{
    'pending activities on this device':'Activités en attente sur cet appareil',
    'waiting to sync':'En attente de synchronisation','waiting for retry':'En attente d’une nouvelle tentative',
    'needs attention':'À vérifier','inventory adjustment':'Ajustement du stock',
    'sale invoice recorded':'Facture de vente enregistrée','sale recorded':'Vente enregistrée',
    'sale voided':'Vente annulée','product saved':'Produit enregistré',
    'product deleted':'Produit supprimé','expense recorded':'Dépense enregistrée',
    'expense deleted':'Dépense supprimée','accounting entry':'Écriture comptable',
    'accounting record':'Donnée comptable','shericeri memory':'Mémoire Shericeri',
    'business profile':'Profil de l’entreprise','purchase recorded':'Achat enregistré',
    'cash movement':'Mouvement de trésorerie','budget updated':'Budget mis à jour',
    'cost value':'Valeur du stock','quantity':'Quantité','adjustment':'Ajustement',
    'debit':'Débit','everything is synchronized.':'Tout est synchronisé.',
    'the server rejected this activity. review permissions or the reported data error.':'Le serveur a rejeté cette activité. Vérifiez les autorisations ou les données signalées.',
    'a previous sync attempt failed; automatic retry is scheduled.':'La tentative précédente a échoué ; une nouvelle tentative est programmée.',
    'saved on this device and waiting for the next sync attempt.':'Enregistré sur cet appareil et en attente de la prochaine tentative.',
    'review and repair ledger':'Vérifier et corriger le grand livre',
    'repairing ledger…':'Correction du grand livre en cours…',
    'only an authorized finance manager or owner can repair the ledger.':'Seul le propriétaire ou un responsable financier autorisé peut corriger le grand livre.',
    'refresh the server data before repairing the ledger.':'Actualisez les données du serveur avant de corriger le grand livre.',
    'the ledger is already balanced.':'Le grand livre est déjà équilibré.'

  });
  phraseFragments.rw.push(
    [' pending activities on this device',' ibikorwa bitegereje koherezwa kuri iki gikoresho'],
    [' need attention',' bisaba ko ubyitaho'],['Total ','Igiteranyo: '],['Stock ','Ububiko: '],
    ['Cost value ','Agaciro k’ibicuruzwa: '],['Quantity ','Umubare: '],['Debit ','Ibyishyuwe: '],
    ['Next retry: ','Kongera kugerageza: '],['attempts: ','Ibyageragejwe: '],['line(s)','imirongo']
  );
  phraseFragments.fr.push(
    [' pending activities on this device',' activités en attente sur cet appareil'],
    [' need attention',' nécessitent votre attention'],['Total ','Total : '],['Stock ','Stock : '],
    ['Cost value ','Valeur du stock : '],['Quantity ','Quantité : '],['Debit ','Débit : '],
    ['Next retry: ','Nouvel essai : '],['attempts: ','Tentatives : '],['line(s)','ligne(s)']
  );
  phraseFragments.rw.push(
    ['Assets = liabilities + equity.','Umutungo ungana n’imyenda hiyongereyeho igishoro.'],
    ['The statement balances.','Iyi raporo iraringaniye.'],['Difference:','Itandukaniro:'],['The statement is not reconciled.','Iyi raporo ntiraringanizwa.'],
    ['Financial statements are NOT reconciled: ','Raporo z’imari ntiziraringanijwe: '],
    [' journal entries are missing lines or out of balance. Review the General Ledger before relying on these totals.',' byanditswe mu gitabo cy’ibaruramari bibura imirongo cyangwa ntibiringaniye. Banza urebe igitabo rusange mbere yo gukoresha iyi mibare.'],
    [' journal entry is missing lines or out of balance. Review the General Ledger before relying on these totals.',' cyanditswe mu gitabo cy’ibaruramari kibura imirongo cyangwa ntikiringaniye. Banza urebe igitabo rusange mbere yo gukoresha iyi mibare.'],
    ['The latest server ledger refresh was incomplete. These figures may be cached and are NOT verified. ','Kuvugurura amakuru y’ibaruramari kuri seriveri ntibyuzuye. Iyi mibare ishobora kuba ishaje kandi ntiyemejwe. '],
    ['The latest ledger snapshot has not yet been confirmed from the server. These statements are NOT verified.','Amakuru aheruka y’ibaruramari ntaremezwa na seriveri. Izi raporo ntiziremezwa.'],
    ['Some transactions are still waiting to synchronize. These figures include only data currently available on this device and are NOT yet server-verified.','Hari ibikorwa bitaroherezwa. Iyi mibare ikubiyemo gusa amakuru ari kuri iki gikoresho kandi ntiragenzurwa na seriveri.'],
    ['Balance Sheet does not balance. Assets minus liabilities and equity = ','Imbonerahamwe y’umutungo n’imyenda ntiringaniye. Umutungo ukuyemo imyenda n’igishoro = '],
    ['. Do not rely on this statement until the journal is corrected.','. Ntukishingikirize kuri iyi raporo mbere y’uko igitabo cy’ibaruramari gikosorwa.']
  );
  phraseFragments.fr.push(
    ['Assets = liabilities + equity.','Les actifs sont égaux aux passifs plus les capitaux propres.'],
    ['The statement balances.','L’état est équilibré.'],['Difference:','Écart :'],['The statement is not reconciled.','L’état n’est pas rapproché.'],
    ['Financial statements are NOT reconciled: ','Les états financiers ne sont PAS rapprochés : '],
    [' journal entries are missing lines or out of balance. Review the General Ledger before relying on these totals.',' écritures comptables ont des lignes manquantes ou sont déséquilibrées. Vérifiez le grand livre avant de vous fier à ces totaux.'],
    [' journal entry is missing lines or out of balance. Review the General Ledger before relying on these totals.',' écriture comptable comporte des lignes manquantes ou est déséquilibrée. Vérifiez le grand livre avant de vous fier à ces totaux.'],
    ['The latest server ledger refresh was incomplete. These figures may be cached and are NOT verified. ','La dernière actualisation du grand livre sur le serveur est incomplète. Ces chiffres peuvent être en cache et ne sont PAS vérifiés. '],
    ['The latest ledger snapshot has not yet been confirmed from the server. These statements are NOT verified.','Le dernier instantané du grand livre n’a pas encore été confirmé par le serveur. Ces états ne sont PAS vérifiés.'],
    ['Some transactions are still waiting to synchronize. These figures include only data currently available on this device and are NOT yet server-verified.','Certaines opérations attendent encore la synchronisation. Ces chiffres comprennent uniquement les données disponibles sur cet appareil et ne sont PAS encore vérifiés par le serveur.'],
    ['Balance Sheet does not balance. Assets minus liabilities and equity = ','Le bilan n’est pas équilibré. Les actifs moins les passifs et les capitaux propres = '],
    ['. Do not rely on this statement until the journal is corrected.','. Ne vous fiez pas à cet état avant la correction du journal.']
  );
  // V14.4.79: close static-screen coverage gaps found by the preview localization audit.
  Object.assign(dictionaries.rw,{
    'isolated aibos preview · test data only · not production':'AIBOS iri kugeragezwa ukwaryo · amakuru y’igerageza gusa · si sisitemu ikoreshwa mu kazi',
    'view pw':'Reba porogaramu',
    'home':'Ahabanza','sell':'Gurisha','setting':'Igenamiterere',
    'activity & report period':'Ibikorwa n’igihe cya raporo',
    'choose the dates to review':'Hitamo amatariki ushaka kureba',
    'calendar / selected dates':'Kalendari / amatariki yatoranyijwe',
    'to':'Kugeza',
    '+ add a new product':'＋ Ongeramo igicuruzwa gishya',
    'calendar / custom dates':'Kalendari / amatariki wahisemo',
    'payment status':'Imiterere y’ubwishyu',
    'paid now':'Yishyuwe ubu',
    'paid from':'Yishyuwe kuri',
    'optional — track individual customers when it’s useful. most sales can stay anonymous.':'Si ngombwa — andika umukiriya ku giti cye igihe bikenewe. Ibyinshi mu bicuruzwa bishobora kugurishwa utanditse umukiriya.',
    'product / service':'Igicuruzwa / Serivisi',
    '— select product or enter service —':'— Hitamo igicuruzwa cyangwa wandike serivisi —',
    'hello! i’m your business advisor. ask me:':'Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza uti:',
    'voice is language-locked: shericeri speaks one selected language at a time. english and french use the device speech engine. kinyarwanda uses online voice generation when connected, with the installed local voice bridge as an offline option where supported.':'Ururimi rwa Shericeri ruhitwamo rumwe icyarimwe. Icyongereza n’Igifaransa bikoresha ijwi rya telefoni cyangwa mudasobwa. Ikinyarwanda gikoresha ijwi ryo kuri internet iyo ihari; ku bikoresho bibishyigikira, ijwi ryabitswe rishobora gukoreshwa nta internet.',
    'sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let’s talk.':'Sherry-Cherry yiteguye kugufasha mu by’imari, ibaruramari n’isesengura ry’ubucuruzi. Kanda kuri mikoro tuganire.',
    'what is this bill for?':'Iyi fagitire ni iyo iki?',
    'service / professional fees':'Serivisi / amafaranga y’abanyamwuga',
    'other asset or purchase':'Ikindi umutungo cyangwa ikindi cyaguzwe',
    'debit account for this purchase':'Konti igomba kwandikwaho ikiguzi cy’icyaguzwe',
    'select a supplier to view saved contact details.':'Hitamo utanga ibicuruzwa kugira ngo urebe amakuru ye y’itumanaho.',
    'for stock received into inventory, use record purchase / restock. do not record the same stock receipt in both places; that would duplicate inventory and supplier payable balances.':'Ku bicuruzwa byinjiye mu bubiko, koresha Andika ibyo waranguye / Ongera ububiko. Ntukandike ibyinjijwe mu bubiko ahantu hombi kuko byatuma ububiko n’amadeni y’utanga ibicuruzwa byikuba kabiri.',
    'customer':'Umukiriya',
    'customer records and customer invoices.':'Amakuru y’abakiriya n’inyemezabuguzi zabo.',
    'suppliers & purchases':'Abaranguza n’ibyaguzwe',
    'supplier records, supplier bills and restocking.':'Amakuru y’abaranguza, fagitire zabo no kongera ububiko.',
    'payments, cash, tax, accounts and bookkeeping.':'Ubwishyu, amafaranga, imisoro, konti n’ibaruramari.',
    'ask questions about your business records.':'Baza ibibazo ku makuru y’ubucuruzi bwawe.',
    'return':'Subiza','refresh insight':'Ongera usesengure',
    'track business money and review the reports generated from your records.':'Kurikirana amafaranga y’ubucuruzi kandi urebe raporo zishingiye ku makuru wanditse.',
    'view reports':'Reba raporo',
    'pay recorded expense':'Ishyura ikiguzi cyanditswe',
    'other expense (ledger only)':'Ikindi kiguzi (ibaruramari gusa)',
    'related invoice, bill or expense':'Inyemezabuguzi, fagitire cyangwa ikiguzi bifitanye isano'
  });
  Object.assign(dictionaries.fr,{
    'isolated aibos preview · test data only · not production':'Aperçu AIBOS isolé · données de test uniquement · hors production',
    'view pw':'Voir l’application',
    'home':'Accueil','sell':'Vendre','setting':'Paramètres',
    'activity & report period':'Activité et période du rapport',
    'choose the dates to review':'Choisissez les dates à examiner',
    'calendar / selected dates':'Calendrier / dates sélectionnées',
    'to':'Au',
    '+ add a new product':'＋ Ajouter un nouveau produit',
    'calendar / custom dates':'Calendrier / dates personnalisées',
    'payment status':'Statut du paiement',
    'paid now':'Payé maintenant',
    'paid from':'Payé depuis',
    'optional — track individual customers when it’s useful. most sales can stay anonymous.':'Facultatif — identifiez chaque client lorsque cela est utile. La plupart des ventes peuvent rester anonymes.',
    'product / service':'Produit / Service',
    '— select product or enter service —':'— Sélectionnez un produit ou saisissez un service —',
    'hello! i’m your business advisor. ask me:':'Bonjour ! Je suis votre conseiller commercial. Demandez-moi :',
    'voice is language-locked: shericeri speaks one selected language at a time. english and french use the device speech engine. kinyarwanda uses online voice generation when connected, with the installed local voice bridge as an offline option where supported.':'La langue de Shericeri est verrouillée sur une seule langue à la fois. L’anglais et le français utilisent le moteur vocal de l’appareil. Le kinyarwanda utilise la synthèse vocale en ligne lorsqu’une connexion est disponible ; une voix locale peut être utilisée hors ligne sur les appareils compatibles.',
    'sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let’s talk.':'Sherry-Cherry est à votre service pour la finance, la comptabilité et l’analyse commerciale. Touchez le micro pour commencer.',
    'what is this bill for?':'Quel est l’objet de cette facture ?',
    'service / professional fees':'Services / honoraires professionnels',
    'other asset or purchase':'Autre actif ou achat',
    'debit account for this purchase':'Compte à débiter pour cet achat',
    'select a supplier to view saved contact details.':'Sélectionnez un fournisseur pour afficher ses coordonnées enregistrées.',
    'for stock received into inventory, use record purchase / restock. do not record the same stock receipt in both places; that would duplicate inventory and supplier payable balances.':'Pour les marchandises reçues en stock, utilisez Enregistrer un achat / Réapprovisionner. N’enregistrez pas la même réception aux deux endroits : cela doublerait le stock et les dettes fournisseurs.',
    'customer':'Client',
    'customer records and customer invoices.':'Fiches clients et factures clients.',
    'suppliers & purchases':'Fournisseurs et achats',
    'supplier records, supplier bills and restocking.':'Fiches fournisseurs, factures fournisseurs et réapprovisionnement.',
    'payments, cash, tax, accounts and bookkeeping.':'Paiements, trésorerie, taxes, comptes et comptabilité.',
    'ask questions about your business records.':'Posez des questions sur les données de votre entreprise.',
    'return':'Retour','refresh insight':'Actualiser l’analyse',
    'track business money and review the reports generated from your records.':'Suivez les finances de l’entreprise et consultez les rapports générés à partir de vos données.',
    'view reports':'Voir les rapports',
    'pay recorded expense':'Payer la dépense enregistrée',
    'other expense (ledger only)':'Autre dépense (grand livre uniquement)',
    'related invoice, bill or expense':'Facture client, facture fournisseur ou dépense associée'
  });
  Object.assign(dictionaries.rw,{
    '⌂ home':'⌂ Ahabanza','＋ sell':'＋ Gurisha','▦ stock':'▦ Ububiko','⚙ setting':'⚙ Igenamiterere',
    "optional — track individual customers when it's useful. most sales can stay anonymous.":'Si ngombwa — andika umukiriya ku giti cye igihe bikenewe. Ibyinshi mu bicuruzwa bishobora kugurishwa utanditse umukiriya.',
    "hello! i'm your business advisor. ask me:":'Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza uti:',
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":'Sherry-Cherry yiteguye kugufasha mu by’imari, ibaruramari n’isesengura ry’ubucuruzi. Kanda kuri mikoro tuganire.',
    '▤ reports':'▤ Raporo','✦ ai business advisor':'✦ Umujyanama w’ubucuruzi wa AI','🎙 shericeri':'🎙 Shericeri',
    '☺ customer':'☺ Umukiriya','↩ return':'↩ Subiza','↻ refresh insight':'↻ Ongera usesengure'
  });
  Object.assign(dictionaries.fr,{
    '⌂ home':'⌂ Accueil','＋ sell':'＋ Vendre','▦ stock':'▦ Stock','⚙ setting':'⚙ Paramètres',
    "optional — track individual customers when it's useful. most sales can stay anonymous.":'Facultatif — identifiez chaque client lorsque cela est utile. La plupart des ventes peuvent rester anonymes.',
    "hello! i'm your business advisor. ask me:":'Bonjour ! Je suis votre conseiller commercial. Demandez-moi :',
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":'Sherry-Cherry est à votre service pour la finance, la comptabilité et l’analyse commerciale. Touchez le micro pour commencer.',
    '▤ reports':'▤ Rapports','✦ ai business advisor':'✦ Conseiller commercial IA','🎙 shericeri':'🎙 Shericeri',
    '☺ customer':'☺ Client','↩ return':'↩ Retour','↻ refresh insight':'↻ Actualiser l’analyse'
  });
  Object.assign(dictionaries.rw,{
    "optional — track individual customers when it's useful. most sales can stay anonymous.":'Si ngombwa — andika umukiriya ku giti cye igihe bikenewe. Ibyinshi mu bicuruzwa bishobora kugurishwa utanditse umukiriya.',
    "hello! i'm your business advisor. ask me:":'Muraho! Ndi umujyanama wawe mu bucuruzi. Mbaza uti:',
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":'Sherry-Cherry yiteguye kugufasha mu by’imari, ibaruramari n’isesengura ry’ubucuruzi. Kanda kuri mikoro tuganire.',
    'match an existing received purchase (optional)':'Huza na raporo y’igura yamaze kwakirwa (si ngombwa)',
    'linked purchase':'Igurwa ryahujwe','not linked':'Ntirahuzwa',
    '— select a supplier bill or received purchase —':'— Hitamo fagitire y’utanga ibicuruzwa cyangwa igurwa ryakiriwe —'
  });
  Object.assign(dictionaries.fr,{
    "optional — track individual customers when it's useful. most sales can stay anonymous.":'Facultatif — identifiez chaque client lorsque cela est utile. La plupart des ventes peuvent rester anonymes.',
    "hello! i'm your business advisor. ask me:":'Bonjour ! Je suis votre conseiller commercial. Demandez-moi :',
    "sherry-cherry, at your service — finance, accounting, business intelligence, and the occasional bad pun. tap the mic and let's talk.":'Sherry-Cherry est à votre service pour la finance, la comptabilité et l’analyse commerciale. Touchez le micro pour commencer.',
    'match an existing received purchase (optional)':'Associer à un achat reçu existant (facultatif)',
    'linked purchase':'Achat associé','not linked':'Non associé',
    '— select a supplier bill or received purchase —':'— Sélectionnez une facture fournisseur ou un achat reçu —'
  });
  Object.assign(dictionaries.rw,{
    'link the supplier bill to a purchase already recorded in stock. this prevents a second inventory and payable journal.':'Huza fagitire y’utanga ibicuruzwa n’igurwa ryanditswe mbere mu bubiko. Ibi birinda kongera kwandika ububiko n’umwenda w’utanga ibicuruzwa.',
    'bill created and matched to the existing purchase. no duplicate inventory/payable journal was posted.':'Fagitire yarakozwe kandi ihuzwa n’igurwa risanzwe rihari. Nta nyandiko y’ububiko cyangwa umwenda yikubiyemo yongeye gushyirwaho.',
    'bill created.':'Fagitire yarakozwe.',
    'this purchase is already linked to another supplier bill.':'Iri gurwa risanzwe rifitanye isano n’indi fagitire y’utanga ibicuruzwa.',
    'the selected purchase does not belong to this supplier or is not received.':'Iri gurwa wahisemo si iry’uyu mutanga ibicuruzwa cyangwa ntirirakirwa.',
    'the bill total must match the recorded purchase total of':'Igiteranyo cya fagitire kigomba kungana n’igiteranyo cy’igurwa ryanditswe kingana na',
    'paid':'Yishyuwe','bill match':'Ihuriro rya fagitire'
  });
  Object.assign(dictionaries.fr,{
    'link the supplier bill to a purchase already recorded in stock. this prevents a second inventory and payable journal.':'Associez la facture fournisseur à un achat déjà enregistré en stock. Cela évite de comptabiliser deux fois le stock et la dette fournisseur.',
    'bill created and matched to the existing purchase. no duplicate inventory/payable journal was posted.':'La facture a été créée et associée à l’achat existant. Aucune seconde écriture de stock ou de dette fournisseur n’a été comptabilisée.',
    'bill created.':'Facture créée.',
    'this purchase is already linked to another supplier bill.':'Cet achat est déjà associé à une autre facture fournisseur.',
    'the selected purchase does not belong to this supplier or is not received.':'Cet achat ne correspond pas à ce fournisseur ou n’a pas encore été reçu.',
    'the bill total must match the recorded purchase total of':'Le total de la facture doit correspondre au total de l’achat enregistré de',
    'paid':'Payé','bill match':'Association de facture'
  });
  Object.assign(dictionaries.rw,{
    'select a supplier so this purchase can be tracked and settled through accounts payable.':'Hitamo utanga ibicuruzwa kugira ngo igurwa rikurikiranwe kandi umwenda wishyurwe muri Konti z’Abishyuzwa.'
  });
  Object.assign(dictionaries.fr,{
    'select a supplier so this purchase can be tracked and settled through accounts payable.':'Sélectionnez un fournisseur afin de suivre cet achat et de régler la dette dans les comptes fournisseurs.'
  });
  const normalize=s=>String(s||'').replace(/\s+/g,' ').trim().toLocaleLowerCase();

  const dynamicPrefixKeys=[
    'a new verification code was sent to','cart quantity exceeds available stock for',
    'cash movement saved, but its accounting entry could not be posted:','confirm sale?',
    'cancel this ordered purchase? reason:','delete this budget? reason:',
    'delete this cash movement? reason:','delete this expense? reason:','deactivate',
    'expense deleted, but the accounting reversal could not be posted:','not enough stock for',
    'outstanding:','payment exceeds the outstanding balance of',
    'payment exceeds the outstanding expense balance of','payment exceeds the outstanding supplier balance of',
    'phone:','purchase saved and stock updated, but its accounting journal needs attention:',
    'purchase was not recorded because its accounting setup is unavailable:','reason to',
    'record this','retry','set a new 6–8 digit pin for','this invoice will exceed the customer credit limit of'
  ].sort((a,b)=>b.length-a.length);
  function normalizeWithMap(value){
    const original=String(value??'');let text='',positions=[];
    for(let i=0;i<original.length;i++){
      const ch=original[i];
      if(/\s/.test(ch)){if(text&&!text.endsWith(' ')){text+=' ';positions.push(i);}continue;}
      const lower=ch.toLocaleLowerCase();
      for(let j=0;j<lower.length;j++){text+=lower[j];positions.push(i);}
    }
    if(text.endsWith(' ')){text=text.slice(0,-1);positions.pop();}
    return{text,positions};
  }

  function translateString(original,lang){
    if(lang==='en')return original;
    const key=normalize(original);
    if(!key||!/[a-zA-Z]/.test(key))return original;
    const tracked=coverageSeen[lang]&&key;
    if(tracked)coverageSeen[lang].add(key);
    if(!localeBundleStatus[lang]?.complete&&!localeBundleStatus[lang]?.reviewAvailable)throw new Error('Locale bundle is incomplete or unavailable: '+String(lang));
    const dict=dictionaries[lang]||{};
    if(Object.prototype.hasOwnProperty.call(dict,key))return dict[key];
    const mapped=normalizeWithMap(original);
    for(const prefix of dynamicPrefixKeys){
      if(!mapped.text.startsWith(prefix+' '))continue;
      if(!Object.prototype.hasOwnProperty.call(dict,prefix)){
        if(requiredLocaleKeys.has(prefix))throw new Error('Required dynamic translation prefix is missing for '+String(lang)+': '+prefix);
        continue;
      }
      const suffixStart=mapped.positions[prefix.length];
      if(suffixStart===undefined)continue;
      if(coveragePrefixHits[lang])coveragePrefixHits[lang].add(prefix);
      return String(dict[prefix]).replace(/[ \t]+$/,'')+String(original).slice(suffixStart);
    }
    if(requiredLocaleKeys.has(key)){
      if(tracked)coverageMissing[lang].add(key);
      throw new Error('Required translation key is missing for '+String(lang)+': '+key);
    }
    if(tracked&&coverageUnknown[lang])coverageUnknown[lang].add(key);
    return original;
  }
  function translateNode(node){
    if(!node||node.nodeType!==Node.TEXT_NODE)return;
    if(node.parentElement?.closest('script,style,noscript,textarea,pre,code,[data-no-translate]'))return;
    let record=originals.get(node);
    if(!record){record={source:node.nodeValue,lastTranslated:null};originals.set(node,record);}
    else if(node.nodeValue!==record.lastTranslated){record.source=node.nodeValue;}
    const translated=translateString(record.source,current);
    record.lastTranslated=translated;
    if(node.nodeValue!==translated)node.nodeValue=translated;
  }
  const attrs=['placeholder','title','aria-label'];
  function translateElement(el){
    if(!el||el.nodeType!==Node.ELEMENT_NODE||el.closest('script,style,noscript,[data-no-translate]'))return;
    attrs.forEach(attr=>{
      if(!el.hasAttribute(attr))return;
      const key='data-aibos-original-'+attr,lastKey='data-aibos-last-'+attr;
      const currentValue=el.getAttribute(attr);
      if(!el.hasAttribute(key))el.setAttribute(key,currentValue);
      else if(currentValue!==el.getAttribute(lastKey))el.setAttribute(key,currentValue);
      const translated=translateString(el.getAttribute(key),current);
      el.setAttribute(lastKey,translated);
      if(currentValue!==translated)el.setAttribute(attr,translated);
    });
    if(el.tagName==='INPUT'&&el.type==='submit'){
      const currentValue=el.value;
      if(!el.hasAttribute('data-aibos-original-value'))el.setAttribute('data-aibos-original-value',currentValue);
      else if(currentValue!==el.getAttribute('data-aibos-last-value'))el.setAttribute('data-aibos-original-value',currentValue);
      const translated=translateString(el.getAttribute('data-aibos-original-value'),current);
      el.setAttribute('data-aibos-last-value',translated);
      if(currentValue!==translated)el.value=translated;
    }
  }
  function walk(root){
    if(root.nodeType===Node.TEXT_NODE){translateNode(root);return;}
    if(root.nodeType!==Node.ELEMENT_NODE&&root!==document)return;
    if(root.nodeType===Node.ELEMENT_NODE)translateElement(root);
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;while((node=walker.nextNode()))translateNode(node);
    if(root.querySelectorAll)root.querySelectorAll('*').forEach(translateElement);
  }
  function preflightLanguage(root,lang){
    if(lang==='en')return true;
    const checkText=node=>{
      if(node.parentElement?.closest('script,style,noscript,textarea,pre,code,[data-no-translate]'))return;
      const record=originals.get(node),source=record&&node.nodeValue===record.lastTranslated?record.source:node.nodeValue;
      translateString(source,lang);
    };
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;
    while((node=walker.nextNode()))checkText(node);
    const elements=[];if(root.nodeType===Node.ELEMENT_NODE)elements.push(root);
    if(root.querySelectorAll)elements.push(...root.querySelectorAll('*'));
    for(const el of elements){
      if(el.closest('script,style,noscript,[data-no-translate]'))continue;
      attrs.forEach(attr=>{
        if(!el.hasAttribute(attr))return;
        const originalKey='data-aibos-original-'+attr;
        const value=el.hasAttribute(originalKey)?el.getAttribute(originalKey):el.getAttribute(attr);
        translateString(value,lang);
      });
      if(el.tagName==='INPUT'&&el.type==='submit'){
        const value=el.getAttribute('data-aibos-original-value')??el.value;
        translateString(value,lang);
      }
    }
    return true;
  }
  function captureLanguageSnapshot(root){
    const texts=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;
    while((node=walker.nextNode())){const record=originals.get(node);texts.push({node,value:node.nodeValue,record,source:record?.source,lastTranslated:record?.lastTranslated});}
    const elements=[];if(root.nodeType===Node.ELEMENT_NODE)elements.push(root);
    if(root.querySelectorAll)elements.push(...root.querySelectorAll('*'));
    const attrs=elements.map(el=>({el,attributes:Array.from(el.attributes).map(a=>[a.name,a.value]),value:('value'in el)?el.value:undefined}));
    return{texts,attrs,htmlLang:document.documentElement.lang};
  }
  function restoreLanguageSnapshot(snapshot){
    for(const item of snapshot.texts){item.node.nodeValue=item.value;if(item.record){item.record.source=item.source;item.record.lastTranslated=item.lastTranslated;}}
    for(const item of snapshot.attrs){
      const el=item.el,keep=new Set(item.attributes.map(a=>a[0]));
      Array.from(el.attributes).forEach(a=>{if(!keep.has(a.name))el.removeAttribute(a.name);});
      item.attributes.forEach(([name,value])=>el.setAttribute(name,value));
      if(item.value!==undefined)el.value=item.value;
    }
    document.documentElement.lang=snapshot.htmlLang;
  }
  function applyLanguage(lang){
    const requested=String(lang||'en').toLowerCase(),picker=document.getElementById('aibosLanguageSelect');
    if(!supported.includes(requested)){
      if(picker)picker.value=current;
      const message='That language is not available yet because its complete translation pack has not passed validation. Your current language has been kept.';
      if(typeof sheriToast==='function')sheriToast(message,'warning');else console.warn(message);
      return false;
    }
    try{preflightLanguage(document.body,requested);}catch(error){
      if(picker)picker.value=current;
      const message='The language change was stopped because a required translation is missing. Your current language has been kept.';
      if(typeof sheriToast==='function')sheriToast(message,'warning');else console.warn(message,error);
      return false;
    }
    const snapshot=captureLanguageSnapshot(document.body),previous=current;
    try{
      current=requested;document.documentElement.lang=current;walk(document.body);
      if(picker&&picker.value!==current)picker.value=current;
      try{window.localStorage.setItem('aibos_language',current)}catch(_){try{window.sessionStorage.setItem('aibos_language',current)}catch(__){}}
      window.dispatchEvent(new CustomEvent('aibos:languagechange',{detail:{language:current}}));
      return true;
    }catch(error){
      restoreLanguageSnapshot(snapshot);current=previous;
      if(picker)picker.value=previous;
      const message='The language change could not be completed. Your previous language has been restored.';
      if(typeof sheriToast==='function')sheriToast(message,'warning');else console.warn(message,error);
      return false;
    }
  }
    async function init(){
    const picker=document.getElementById('aibosLanguageSelect');
    if(!picker)return;
    let saved='en';try{saved=window.localStorage.getItem('aibos_language')||'en'}catch(_){try{saved=window.sessionStorage.getItem('aibos_language')||'en'}catch(__){}}
    picker.addEventListener('change',()=>applyLanguage(picker.value));
    if(!window.__AIBOS_I18N_DIALOGS){
      const nativeAlert=window.alert.bind(window),nativeConfirm=window.confirm.bind(window),nativePrompt=window.prompt.bind(window);
      window.alert=message=>nativeAlert(translateString(String(message??''),current));
      window.confirm=message=>nativeConfirm(translateString(String(message??''),current));
      window.prompt=(message,defaultValue)=>nativePrompt(translateString(String(message??''),current),defaultValue);
      window.__AIBOS_I18N_DIALOGS=true;
    }
    try{await loadLocalePacks()}catch(error){console.error('[AIBOS locale] initialization failed',error);for(const locale of AIBOS_LOCALE_CODES)localeBundleStatus[locale]={complete:false,reviewAvailable:true,reason:'Built-in translations and English fallbacks remain available.'};supported=['en',...AIBOS_LOCALE_CODES];}
    // Language selection is a permanent product capability, never gated by review or environment.
    supported=['en',...AIBOS_LOCALE_CODES];
    Array.from(picker.options).forEach(option=>{option.disabled=false;});
    console.info('[AIBOS locale] picker readiness',JSON.stringify({origin:location.origin,path:location.pathname,supported,options:Array.from(picker.options).map(option=>({value:option.value,disabled:option.disabled})),status:localeBundleStatus}));
    // Draft-language review remains available in this isolated preview without a blocking banner.
    if(!applyLanguage(saved)){
      try{window.localStorage.setItem('aibos_language','en')}catch(_){try{window.sessionStorage.setItem('aibos_language','en')}catch(__){}}
      current='en';
    }
    // Batch DOM translations to one frame. The English UI is already authored
    // in English, so observing every dashboard mutation there is unnecessary work.
    const pendingTranslationNodes=new Set();
    let translationFrame=0;
    const flushPendingTranslations=()=>{
      translationFrame=0;
      if(current==='en'){pendingTranslationNodes.clear();return;}
      try{
        const nodes=[...pendingTranslationNodes];pendingTranslationNodes.clear();
        const roots=nodes.filter(node=>!nodes.some(other=>other!==node&&other.contains?.(node)));
        for(const node of roots)if(node.isConnected)walk(node);
      }catch(error){
        console.error('[AIBOS locale mutation]',error);
        if(current!=='en'&&supported.includes('en')){
          applyLanguage('en');
          if(typeof sheriToast==='function')sheriToast('The display returned to English because a new interface item was missing a required translation.','warning');
        }
      }
    };
    const observer=new MutationObserver(records=>{
      if(current==='en')return;
      for(const record of records){
        if(record.type==='characterData')pendingTranslationNodes.add(record.target);
        if(record.type==='attributes')pendingTranslationNodes.add(record.target);
        for(const node of record.addedNodes||[])pendingTranslationNodes.add(node);
      }
      if(pendingTranslationNodes.size&&!translationFrame)translationFrame=requestAnimationFrame(flushPendingTranslations);
    });
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
    window.AIBOS_I18N={version:'3',getLanguage:()=>current,setLanguage:applyLanguage,loadPacks:loadLocalePacks,getSupportedLanguages:()=>supported.slice(),getLocaleStatus:()=>JSON.parse(JSON.stringify(localeBundleStatus)),getPackVersion:()=>AIBOS_LOCALE_RELEASE_VERSION,translate:(s,lang)=>translateString(s,lang||current),getCoverageReport:()=>Object.keys(coverageSeen).map(lang=>({language:lang,uniqueStrings:coverageSeen[lang].size,exactEnglishFallbacks:coverageMissing[lang].size,prefixTranslations:coveragePrefixHits[lang].size,unknownDynamicStrings:coverageUnknown[lang].size,exactCoveragePercent:Math.max(0,coverageSeen[lang].size-coverageUnknown[lang].size)?Math.round((1-coverageMissing[lang].size/Math.max(1,coverageSeen[lang].size-coverageUnknown[lang].size))*10000)/100:100})),resetCoverageReport:()=>{Object.values(coverageSeen).forEach(set=>set.clear());Object.values(coverageMissing).forEach(set=>set.clear());Object.values(coveragePrefixHits).forEach(set=>set.clear());Object.values(coverageUnknown).forEach(set=>set.clear());}};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
