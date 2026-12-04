export type SalesProduct = {
  id: string;
  name: string;
  volume: string;
  volumeMl: number;
  image: string;
};

export type SalesFamily = {
  id: string;
  category: string;
  name: string;
  products: SalesProduct[];
};

export type SalesCategory = {
  id: string;
  name: string;
  families: SalesFamily[];
};

export type SalesSlide = {
  id: string;
  category: string;
  family: string;
  products: SalesProduct[];
};

const standardVolumes = ['2000 ml', '1000 ml', '1050 ml', '750 ml', '375 ml', '260 ml'];
const aguardienteImagesPath = '/assets/products/Aguardiente Antioqueño/';
const ronImagesPath = '/assets/products/Ron Medellin/';

function productImage(folder: string, filename: string): string {
  return `${folder}${filename}.webp`;
}

const productImages = {
  verde: {
    '1750 ml': productImage(aguardienteImagesPath, 'Antioqueño 24° Sin Azúcar (Verde) 1750 ml'),
    '1000 ml': productImage(aguardienteImagesPath, 'Antioqueño 24° Sin Azúcar (Verde) 1000 ml'),
    '1050 ml': productImage(aguardienteImagesPath, 'Antioqueño 24° Sin Azúcar (Verde)Tetrapack 1050 ml'),
    '750 ml': productImage(aguardienteImagesPath, 'Antioqueño 24° Sin Azúcar (Verde) 750 ml'),
    '375 ml': productImage(aguardienteImagesPath, 'Antioqueño 24° Sin Azúcar (Verde) 375 ml'),
    '260 ml': productImage(aguardienteImagesPath, 'Antioqueño 24° Sin Azúcar (Verde)Tetrapack 260 ml'),
  },
  azul: {
    '2000 ml': productImage(aguardienteImagesPath, 'Antioqueño Sin Azúcar (Azul) 2000 ml'),
    '1000 ml': productImage(aguardienteImagesPath, 'Antioqueño Sin Azúcar (Azul) 1000 ml'),
    '1050 ml': productImage(aguardienteImagesPath, 'Antioqueño Sin Azúcar (Azul)Tetrapack 1050 ml'),
    '750 ml': productImage(aguardienteImagesPath, 'Antioqueño Sin Azúcar (Azul) 750 ml'),
    '375 ml': productImage(aguardienteImagesPath, 'Antioqueño Sin Azúcar (Azul) 375 ml'),
    '260 ml': productImage(aguardienteImagesPath, 'Antioqueño Sin Azúcar (Azul)Tetrapack 260 ml'),
  },
  tradicional: {
    '2000 ml': productImage(aguardienteImagesPath, 'Antioqueño Tradicional (Rojo) 2000 ml'),
    '1000 ml': productImage(aguardienteImagesPath, 'Antioqueño Tradicional (Rojo) 1000 ml'),
    '1050 ml': productImage(aguardienteImagesPath, 'Antioqueño Tradicional (Rojo)Tetrapack 1050 ml'),
    '750 ml': productImage(aguardienteImagesPath, 'Antioqueño Tradicional (Rojo) 750 ml'),
    '375 ml': productImage(aguardienteImagesPath, 'Antioqueño Tradicional (Rojo) 375 ml'),
    '260 ml': productImage(aguardienteImagesPath, 'Antioqueño Tradicional (Rojo)Tetrapack 260 ml'),
  },
  premium: {
    '750 ml': productImage(aguardienteImagesPath, 'Antioqueño Real Sin Azúcar (Premium) 750 ml'),
  },
  ronDorado: {
    '750 ml': productImage(ronImagesPath, 'Ron Medellín Dorado 750 ml'),
    '375 ml': productImage(ronImagesPath, 'Ron Medellín Dorado 375 ml'),
  },
  ronAnejo: {
    '2000 ml': productImage(ronImagesPath, 'Ron Medellín Añejo 3 años 2000 ml'),
    '1000 ml': productImage(ronImagesPath, 'Ron Medellín Añejo 3 años 1000 ml'),
    '1050 ml': productImage(ronImagesPath, 'Ron Medellín Añejo 3 años 1050 ml'),
    '750 ml': productImage(ronImagesPath, 'Ron Medellín Añejo 3 años 750 ml'),
    '375 ml': productImage(ronImagesPath, 'Ron Medellín Añejo 3 años 375 ml'),
    '260 ml': productImage(ronImagesPath, 'Ron Medellín Añejo 3 años 260 ml'),
  },
  ron5Anos: {
    '750 ml': productImage(ronImagesPath, 'Ron Medellín 5 años Extra Añejo 750 ml'),
    '375 ml': productImage(ronImagesPath, 'Ron Medellín 5 años Extra Añejo 375 ml'),
  },
  ron8Anos: {
    '750 ml': productImage(ronImagesPath, 'Ron Medellín 8 años Extra Añejo Reserva Especial 750 ml'),
    '375 ml': productImage(ronImagesPath, 'Ron Medellín 8 años Extra Añejo Reserva Especial 375 ml'),
  },
  ron12Anos: {
    '750 ml': productImage(ronImagesPath, 'Ron Medellín 12 años Gran Reserva 750 ml'),
  },
  ron19Anos: {
    '750 ml': productImage(ronImagesPath, 'Ron Medellín 19 años Gran Solera 750 ml'),
  },
};

function createFamily(
  id: string,
  category: string,
  name: string,
  productName: string,
  volumes: string[],
  images: Record<string, string>,
  tetrapackVolumes: string[] = [],
): SalesFamily {
  return {
    id,
    category,
    name,
    products: volumes.map((volume, index) => {
      const image = images[volume];

      if (!image) {
        throw new Error(`Missing product image for ${name} (${volume})`);
      }

      return {
        id: `${id}-${index}`,
        name: `${productName}${tetrapackVolumes.includes(volume) ? ' Tetrapack' : ''}`,
        volume,
        volumeMl: Number.parseInt(volume, 10),
        image,
      };
    }),
  };
}

export const salesFamilies: SalesFamily[] = [
  createFamily(
    'antioqueno-verde',
    'Aguardiente',
    'Antioqueño 24° Sin Azúcar (Verde)',
    'Antioqueño 24° Sin Azúcar (Verde)',
    ['1750 ml', '1000 ml', '1050 ml', '750 ml', '375 ml', '260 ml'],
    productImages.verde,
    ['1050 ml', '260 ml'],
  ),
  createFamily(
    'antioqueno-azul',
    'Aguardiente',
    'Antioqueño Sin Azúcar (Azul)',
    'Antioqueño Sin Azúcar (Azul)',
    standardVolumes,
    productImages.azul,
    ['1050 ml', '260 ml'],
  ),
  createFamily(
    'antioqueno-rojo',
    'Aguardiente',
    'Antioqueño Tradicional (Rojo)',
    'Antioqueño Tradicional (Rojo)',
    standardVolumes,
    productImages.tradicional,
    ['1050 ml', '260 ml'],
  ),
  createFamily(
    'antioqueno-real',
    'Aguardiente',
    'Antioqueño Real Sin Azúcar (Premium)',
    'Antioqueño Real Sin Azúcar (Premium)',
    ['750 ml'],
    productImages.premium,
  ),
  createFamily(
    'ron-dorado',
    'Ron',
    'Ron Medellín Dorado',
    'Ron Medellín Dorado',
    ['750 ml', '375 ml'],
    productImages.ronDorado,
  ),
  createFamily(
    'ron-3 Años',
    'Ron',
    'Ron Medellín Añejo 3 Años',
    'Ron Medellín Añejo 3 años',
    standardVolumes,
    productImages.ronAnejo,
    ['1050 ml', '260 ml'],
  ),
  createFamily(
    'ron-5-anos',
    'Ron especializado',
    'Ron Medellín 5 años Extra Añejo',
    'Ron Medellín 5 años Extra Añejo',
    ['750 ml', '375 ml'],
    productImages.ron5Anos,
  ),
  createFamily(
    'ron-8-anos',
    'Ron especializado',
    'Ron Medellín 8 años Extra Añejo Reserva Especial',
    'Ron Medellín 8 años Extra Añejo Reserva Especial',
    ['750 ml', '375 ml'],
    productImages.ron8Anos,
  ),
  createFamily(
    'ron-12-anos',
    'Ron especializado',
    'Ron Medellín 12 años Gran Reserva',
    'Ron Medellín 12 años Gran Reserva',
    ['750 ml'],
    productImages.ron12Anos,
  ),
  createFamily(
    'ron-19-anos',
    'Ron especializado',
    'Ron Medellín 19 años Gran Solera',
    'Ron Medellín 19 años Gran Solera',
    ['750 ml'],
    productImages.ron19Anos,
  ),
];

export const salesCategories: SalesCategory[] = ['Aguardiente', 'Ron', 'Ron especializado'].map((name) => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  families: salesFamilies.filter((family) => family.category === name),
}));

const specializedFamilies = salesFamilies.filter((family) => family.category === 'Ron especializado');

export const salesSlides: SalesSlide[] = [
  ...salesFamilies
    .filter((family) => family.category !== 'Ron especializado')
    .map((family) => ({
      id: family.id,
      category: family.category,
      family: family.name,
      products: family.products,
    })),
  {
    id: 'ron-especializado',
    category: 'Ron de especialidad',
    family: 'Ron Medellín Especializado',
    products: specializedFamilies.flatMap((family) => family.products),
  },
];
