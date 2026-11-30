const products = [
  {
    id: 1,
    slug: "coconut-oil",
    name: "First Crush Coconut Oil",
    category: "Cooking Oils",
    priceRange: "₹360",
    price: 360,
    originalPrice: 385,
    image: "/products/coconutoil-new.jpg",
    rating: 4.8,
    reviews: 1257,
    description:
      "100% pure coconut oil for cooking, skin-care & haircare. Cold-pressed to retain maximum nutrients.",
    longDescription:
      "Our coconut oil is cold pressed, chemical free, and made using traditional methods to retain maximum natural goodness.",
    benefits: ["100% Natural", "Cold Pressed", "Cruelty Free"],
    sizes: [
      "1 Litre – ₹360"
    ],
    sizeOptions: [
      { size: "1 Litre", price: 360, originalPrice: 385, perUnit: "₹0.36/ml", popular: true, available: true, image: "/products/coconutoil-new.jpg" },
      { size: "500 ml", price: 195, perUnit: "₹0.39/ml", available: false, image: "/products/coconutoil-500ml.jpg" },
      { size: "200 ml", price: 95, perUnit: "₹0.48/ml", available: false, image: "/products/coconutoil-200ml.jpg" }
    ],
    productDetails: [
      { label: "Ingredients", value: "100% Natural Coconut Oil" },
      { label: "Extraction Method", value: "Unroasted" },
      { label: "Shelf Life", value: "9 Months" },
      { label: "Storage", value: "Store in a cool, dry place away from sunlight" },
      { label: "Usage", value: "For cooking, skin care & hair care" }
    ],
    faqs: [
      {
        question: "Is this coconut oil suitable for cooking?",
        answer: "Yes, our coconut oil is 100% pure and edible. It is perfect for cooking, frying, baking and adds a natural flavour to your food."
      },
      {
        question: "Is this oil refined or unrefined?",
        answer: "Our oil is unrefined and cold-pressed to ensure it retains all its natural nutrients, aroma, and flavor."
      },
      {
        question: "Can I use this oil for hair and skin?",
        answer: "Absolutely! It acts as an excellent natural moisturizer for the skin and a deep conditioner for hair."
      },
      {
        question: "How should I store coconut oil?",
        answer: "Keep it in a cool, dry place away from direct sunlight. There is no need to refrigerate it."
      },
      {
        question: "Does coconut oil solidify in winter?",
        answer: "Yes, 100% pure coconut oil naturally solidifies in cooler temperatures. You can gently warm the bottle in warm water to liquefy it."
      }
    ],
    featured: true,
  }
];

export default products;
