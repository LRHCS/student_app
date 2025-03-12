import styled from "styled-components";

export const Card = styled.div`
    border-width: thin;
    padding: 0.75rem;
    border-radius: 0.75rem;
    border-color: rgb(156 163 175);
    margin-right: 0.5rem;
    margin-bottom: 0.5rem;
    width: 100%;
    max-width: 100%;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    transition: all 0.2s ease-in-out;
    height: auto;
    
    /* Small phones */
    @media (min-width: 320px) {
        max-width: calc(100% - 1rem);
        font-size: 0.9rem;
    }
    
    /* Large phones */
    @media (min-width: 480px) {
        max-width: 15rem;
        padding: 0.875rem;
        margin-right: 0.625rem;
        margin-bottom: 0.625rem;
    }
    
    /* Tablets */
    @media (min-width: 768px) {
        max-width: 17rem;
        padding: 1rem;
        margin-right: 0.75rem;
        margin-bottom: 0.75rem;
    }
    
    /* Laptops/Desktops */
    @media (min-width: 1024px) {
        max-width: 20rem;
        padding: 1.25rem;
    }
    
    /* Large screens */
    @media (min-width: 1280px) {
        max-width: 22rem;
        padding: 1.5rem;
    }

    &:hover {
        background-color: rgb(243 244 246);
        transform: translateY(-2px);
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    
    /* Ensures content within cards remains readable on small screens */
    & > * {
        overflow-wrap: break-word;
        word-wrap: break-word;
    }
`

export const ResponsiveCardGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 1rem;
    width: 100%;
    
    @media (min-width: 640px) {
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 1.25rem;
    }
    
    @media (min-width: 1200px) {
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 1.5rem;
    }
`

