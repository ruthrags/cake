import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../hooks/useApp";
import { aiService } from "../services/aiService";
import { cartService } from "../services/cartService";
import { cakeService } from "../services/cakeService";
import "../styles/CustomizationPage.css";

export function CustomizationPage() {
  const { token, user, notify, setCartCount } = useApp();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState(null);
  const [design, setDesign] = useState("");
  const [designImage, setDesignImage] = useState("");
  const [cakes, setCakes] = useState([]);
  const [selectedCakeId, setSelectedCakeId] = useState("");
  const [loading, setLoading] = useState(false);
  const [toppings, setToppings] = useState([]);
  const [selectedShape, setSelectedShape] = useState("round");

  const toppingOptions = ["sprinkles", "berries", "choco-chips", "flowers", "candy"];
  const shapeOptions = ["round", "square", "heart", "hexagon", "sheet"];

  function persistDesign(text) {
    const current = JSON.parse(localStorage.getItem("caike_saved_designs") || "[]");
    const next = [{ id: Date.now(), design: text }, ...current].slice(0, 8);
    localStorage.setItem("caike_saved_designs", JSON.stringify(next));
  }

  useEffect(() => {
    async function loadCakes() {
      try {
        const data = await cakeService.list();
        const cakeList = data.cakes || [];
        setCakes(cakeList);
        if (cakeList.length) {
          setSelectedCakeId(cakeList[0]._id);
        }
      } catch (error) {
        notify(error.message, "error");
      }
    }

    loadCakes();
  }, [notify]);

  async function generateFromPrompt() {
    setLoading(true);
    try {
      const shapeNote = selectedShape ? ` Cake shape: ${selectedShape}.` : "";
      const toppingNote = toppings.length ? ` Include toppings: ${toppings.join(", ")}.` : "";
      const enrichedPrompt = `${prompt}${shapeNote}${toppingNote}`;
      const data = await aiService.generateWithPrompt(enrichedPrompt, token);
      const generated = data.design?.generatedDesign || "No design returned";
      const imageDataUrl = data.imageDataUrl || data.design?.metadata?.imageDataUrl || "";
      setDesign(generated);
      setDesignImage(imageDataUrl);
      persistDesign(generated);
      notify("AI design created from prompt", "success");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function generateFromImage() {
    if (!file) {
      notify("Choose an image first", "warning");
      return;
    }

    setLoading(true);
    try {
      const data = await aiService.generateWithImage(file, token);
      const generated = data.design?.generatedDesign || "No design returned";
      const imageDataUrl = data.imageDataUrl || data.design?.metadata?.imageDataUrl || "";
      setDesign(generated);
      setDesignImage(imageDataUrl);
      persistDesign(generated);
      notify("AI design created from image", "success");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function addDesignToCart() {
    if (!token) {
      notify("Please login to add to cart", "warning");
      return false;
    }
    const fallbackCakeId = selectedCakeId || cakes[0]?._id || "";
    if (!fallbackCakeId) {
      notify("Choose a cake to attach this design", "warning");
      return false;
    }
    if (!selectedCakeId && fallbackCakeId) {
      setSelectedCakeId(fallbackCakeId);
    }

    if (!design && !designImage) {
      notify("Generate a design first", "warning");
      return false;
    }

    try {
      const selectedCake = cakes.find((item) => item._id === fallbackCakeId);
      const sizeOption = selectedCake?.sizeOptions?.[0];
      const shapeLabel = selectedShape ? ` | Shape: ${selectedShape}` : "";
      const baseDesign = design ? design.slice(0, 150) : "Custom AI design";
      const data = await cartService.add(
        {
          cakeId: fallbackCakeId,
          quantity: 1,
          customizationImage: designImage,
          sizeLabel: sizeOption?.label || "",
          sizeWeightKg: sizeOption?.weightKg,
          customization: `${baseDesign}${shapeLabel}${
            toppings.length ? ` | Toppings: ${toppings.join(", ")}` : ""
          }`,
        },
        token
      );
      const count = (data.cart?.items || []).reduce((sum, item) => sum + item.quantity, 0);
      setCartCount(count);
      notify("Generated design added to cart", "success");
      return true;
    } catch (error) {
      notify(error.message, "error");
      return false;
    }
  }

  async function placeOrder() {
    const added = await addDesignToCart();
    if (added) {
      navigate("/cart");
    }
  }

  return (
    <div className="stack-lg custom-wrap">
      <h1>AI Customization</h1>
      <section className="grid-two">
        <article className="panel stack">
          <h3>Prompt to design</h3>
          <textarea
            rows="5"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Two-tier mango cake with watercolor floral style"
          />
          <div className="shape-picker" aria-label="Cake shape">
            {shapeOptions.map((shape) => (
              <button
                key={shape}
                type="button"
                className={`shape-chip ${selectedShape === shape ? "selected" : ""}`}
                onClick={() => setSelectedShape(shape)}
              >
                {shape}
              </button>
            ))}
          </div>
          <div className="topping-cloud" aria-label="Decoration options">
            {toppingOptions.map((item) => {
              const selected = toppings.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  className={`topping-chip ${selected ? "selected" : ""}`}
                  onClick={() => {
                    setToppings((prev) =>
                      prev.includes(item) ? prev.filter((entry) => entry !== item) : [...prev, item]
                    );
                  }}
                >
                  {item}
                </button>
              );
            })}
          </div>
          <button className="btn" type="button" onClick={generateFromPrompt} disabled={loading}>
            {loading ? "Mixing ideas..." : "Generate from prompt"}
          </button>
        </article>

        <article className="panel stack">
          <h3>Image to design</h3>
          <input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0])} />
          <button className="btn" type="button" onClick={generateFromImage} disabled={loading}>
            {loading ? "Analyzing image..." : "Generate from image"}
          </button>
        </article>
      </section>

      <section className="panel stack">
        <h3>Preview</h3>
        {loading ? <div className="cupcake-loader">cupcake loader</div> : null}
      {designImage ? (
        <img className="preview-box preview-image" src={designImage} alt="AI generated cake design" />
      ) : (
        <pre className="preview-box">{design || "Generated cake design appears here"}</pre>
      )}
        {(design || designImage) ? (
          <div className="row-actions">
            <button
              className="btn"
              type="button"
              onClick={placeOrder}
              disabled={loading || !(selectedCakeId || cakes[0]?._id)}
            >
              Place order
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
